import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { generarBorradorCompleto } from '@turenta/adaptadores';
import { detectarCasosNoSoportados } from '@turenta/core';
import { NextResponse } from 'next/server';

import { nombreArchivoBorrador } from '@/lib/nombre-borrador';
import { obtenerRepositorio } from '@/server/composicion';
import { liquidarEnServidor, mismasCasillas } from '@/server/liquidacion';
import { cobroActivo, faltaPago } from '@/server/pagos';
import { leerSesion } from '@/server/sesion';

import type { InsumosPerfil } from '@turenta/core';

interface CuerpoBorrador {
  declarante: { nombres: string; apellidos: string; identificacion: string; actividadEconomica?: string };
  insumos: InsumosPerfil;
  casillasRevisadas: Record<string, number>;
}

const RUTAS_PLANTILLA = [
  join(process.cwd(), '../../packages/adaptadores/plantillas/formulario-210-ag2025.pdf'),
  join(process.cwd(), 'plantillas/formulario-210-ag2025.pdf'),
];

/** Con cobro activo, el PDF es parte de lo que se paga: exige sesión y pago de ese titular y año. */
async function pagoDeLaDescarga(cuerpo: CuerpoBorrador): Promise<string | null> {
  if (!cobroActivo()) {
    return null;
  }
  const sesion = await leerSesion().catch(() => null);
  if (!sesion) {
    return 'Inicia sesión para descargar tu declaración.';
  }
  return faltaPago(sesion.usuarioId, cuerpo.declarante.identificacion, cuerpo.insumos.anioGravable);
}

/** Actividad "borrador descargado" (si hay sesión); nunca rompe la descarga. */
async function registrarDescarga(anioGravable: number): Promise<void> {
  const sesion = await leerSesion().catch(() => null);
  if (!sesion) {
    return;
  }
  await obtenerRepositorio()
    .registrarActividad(sesion.usuarioId, {
      tipo: 'borrador_descargado',
      descripcion: `Borrador 210 del año ${String(anioGravable)} descargado`,
    })
    .catch(() => null);
}

function cargarPlantilla(): Uint8Array {
  const ruta = RUTAS_PLANTILLA.find((r) => existsSync(r));
  if (!ruta) {
    throw new Error('Plantilla del formulario 210 no encontrada');
  }
  return new Uint8Array(readFileSync(ruta));
}

/** Genera y descarga el borrador: formulario 210 oficial diligenciado + resumen. */
export async function POST(request: Request): Promise<Response> {
  try {
    const cuerpo = (await request.json()) as CuerpoBorrador;
    return await generarDescarga(cuerpo);
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error generando el borrador';
    return NextResponse.json({ error: mensaje }, { status: 422 });
  }
}

async function generarDescarga(cuerpo: CuerpoBorrador): Promise<Response> {
  if (!cuerpo?.insumos?.respuestas || !cuerpo.casillasRevisadas || !cuerpo.declarante?.identificacion) {
    return NextResponse.json({ error: 'Revisa y vuelve a calcular tu declaración antes de descargar.' }, { status: 422 });
  }
  const casos = detectarCasosNoSoportados(cuerpo.insumos.respuestas);
  if (casos.length > 0) {
    return NextResponse.json(
      { error: `Declaración incompleta: ${casos.map((c) => c.etiqueta).join('; ')}` },
      { status: 422 },
    );
  }
  const pago = await pagoDeLaDescarga(cuerpo);
  if (pago) {
    return NextResponse.json({ error: pago }, { status: 402 });
  }
  const { resultado, vencimiento } = liquidarEnServidor(cuerpo.insumos, cuerpo.declarante.identificacion);
  if (!mismasCasillas(resultado.casillas, cuerpo.casillasRevisadas)) {
    return NextResponse.json({ error: 'Las cifras cambiaron. Vuelve a calcular y revisa el resultado.' }, { status: 409 });
  }
  const pdf = await generarBorradorCompleto(
    cargarPlantilla(),
    { ...cuerpo.declarante, fechaVencimiento: vencimiento },
    resultado,
  );
  await registrarDescarga(resultado.anioGravable);
  const nombre = nombreArchivoBorrador(cuerpo.declarante, resultado.anioGravable);
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nombre}"`,
    },
  });
}
