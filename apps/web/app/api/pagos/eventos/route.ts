import { NextResponse } from 'next/server';

import { obtenerPagos, obtenerPasarela } from '@/server/composicion';

/**
 * Eventos de Wompi (URL de eventos del dashboard). Solo cuenta lo que llega
 * con firma válida; a lo demás se le responde 401 y no se toca nada.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const pasarela = obtenerPasarela();
  const cuerpo: unknown = await request.json().catch(() => null);
  const transaccion = pasarela?.leerEvento(cuerpo, request.headers.get('x-event-checksum')) ?? null;
  if (!transaccion) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  // Una referencia ajena o un monto distinto se ignoran, pero con 200: si no, Wompi reintenta sin fin.
  await obtenerPagos().registrarTransaccion(transaccion);
  return NextResponse.json({ ok: true });
}
