import { NextResponse } from 'next/server';

import { obtenerPagos } from '@/server/composicion';
import { precioDeclaracion } from '@/server/pagos';
import { leerSesion } from '@/server/sesion';

/** ¿Hay que pagar esta declaración? Sin cobro activo la respuesta es siempre "no". */
export async function GET(request: Request): Promise<NextResponse> {
  const precio = precioDeclaracion();
  if (precio === 0) {
    return NextResponse.json({ cobro: false, precio: 0, pagado: true });
  }
  const sesion = await leerSesion().catch(() => null);
  const parametros = new URL(request.url).searchParams;
  const titular = (parametros.get('titular') ?? '').replace(/\D/g, '');
  const anio = Number(parametros.get('anio'));
  const pagado = sesion ? await obtenerPagos().pagoAprobado(sesion.usuarioId, titular, anio) : false;
  return NextResponse.json({ cobro: true, precio, pagado }, { headers: { 'Cache-Control': 'no-store' } });
}
