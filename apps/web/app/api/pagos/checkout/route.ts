import { randomUUID } from 'node:crypto';

import { pesosACentavos, referenciaDePago } from '@turenta/core';
import { NextResponse } from 'next/server';

import { obtenerPagos, obtenerPasarela, obtenerRepositorio } from '@/server/composicion';
import { precioDeclaracion, urlPublica } from '@/server/pagos';
import { leerSesion } from '@/server/sesion';

/** Crea la orden y devuelve la URL del checkout de Wompi para esa declaración. */
export async function POST(request: Request): Promise<NextResponse> {
  const sesion = await leerSesion();
  if (!sesion) {
    return NextResponse.json({ error: 'Inicia sesión para pagar.' }, { status: 401 });
  }
  const cuerpo = (await request.json().catch(() => ({}))) as { titular?: unknown; anioGravable?: unknown };
  const titular = String(cuerpo.titular ?? '').replace(/\D/g, '');
  const anioGravable = Number(cuerpo.anioGravable);
  const precio = precioDeclaracion();
  const pasarela = obtenerPasarela();
  if (precio === 0 || !pasarela) {
    return NextResponse.json({ error: 'No hay cobro activo.' }, { status: 409 });
  }
  const declaraciones = await obtenerRepositorio().listarDeclaraciones(sesion.usuarioId);
  if (!declaraciones.some((d) => d.titular.identificacion === titular && d.anioGravable === anioGravable)) {
    return NextResponse.json({ error: 'Guarda la declaración antes de pagar.' }, { status: 404 });
  }
  if (await obtenerPagos().pagoAprobado(sesion.usuarioId, titular, anioGravable)) {
    return NextResponse.json({ pagado: true });
  }
  const orden = { referencia: referenciaDePago(anioGravable, randomUUID()), montoCentavos: pesosACentavos(precio) };
  await obtenerPagos().crearPago(sesion.usuarioId, { ...orden, titularIdentificacion: titular, anioGravable });
  const url = pasarela.urlDeCheckout({ ...orden, email: sesion.email, urlRetorno: `${urlPublica(request)}/pagos/resultado` });
  return NextResponse.json({ url });
}
