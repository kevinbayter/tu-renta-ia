import Link from 'next/link';

import { obtenerPagos, obtenerPasarela } from '@/server/composicion';

import type { EstadoPago } from '@turenta/core';

export const dynamic = 'force-dynamic';

const MENSAJES: Record<EstadoPago | 'desconocido', { titulo: string; texto: string }> = {
  aprobado: { titulo: 'Pago aprobado', texto: 'Ya puedes descargar tu declaración y presentarla ante la DIAN.' },
  pendiente: { titulo: 'Pago en proceso', texto: 'Tu banco aún no confirma el pago. Te avisamos apenas quede aprobado; puede tardar unos minutos.' },
  rechazado: { titulo: 'Pago rechazado', texto: 'No se hizo ningún cobro. Puedes intentarlo de nuevo con otro medio de pago.' },
  anulado: { titulo: 'Pago anulado', texto: 'La transacción fue anulada y no quedó cobro.' },
  error: { titulo: 'No se pudo procesar el pago', texto: 'No se hizo ningún cobro. Intenta de nuevo en unos minutos.' },
  desconocido: { titulo: 'No encontramos el pago', texto: 'Si pagaste, se reflejará en unos minutos en Facturación.' },
};

/** Wompi vuelve aquí con ?id=<transacción>. Se confirma contra Wompi, no contra la URL. */
async function estadoDe(id: string): Promise<EstadoPago | 'desconocido'> {
  const pasarela = obtenerPasarela();
  const transaccion = pasarela && id ? await pasarela.consultarTransaccion(id).catch(() => null) : null;
  if (!transaccion) {
    return 'desconocido';
  }
  const pago = await obtenerPagos().registrarTransaccion(transaccion);
  return pago?.estado ?? 'desconocido';
}

export default async function PaginaResultadoPago({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id = '' } = await searchParams;
  const mensaje = MENSAJES[await estadoDe(id)];
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-16 text-center">
      <h1 className="text-2xl font-bold">{mensaje.titulo}</h1>
      <p className="mt-2 text-sm text-texto-suave">{mensaje.texto}</p>
      <Link
        href="/declaracion"
        className="mt-6 inline-block rounded-2xl bg-primario px-5 py-3 font-semibold text-white hover:bg-primario-oscuro"
      >
        Volver a mi declaración
      </Link>
    </main>
  );
}
