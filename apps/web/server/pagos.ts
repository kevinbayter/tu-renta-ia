import { obtenerPagos, obtenerPasarela } from '@/server/composicion';

/**
 * Precio por declaración en pesos (IVA incluido). Sin precio o sin Wompi
 * configurado, TuRenta no cobra: así sigue funcionando la beta gratuita.
 */
export function precioDeclaracion(): number {
  const precio = Number(process.env['PRECIO_DECLARACION_COP'] ?? 0);
  return Number.isFinite(precio) && precio > 0 && obtenerPasarela() ? Math.round(precio) : 0;
}

export function cobroActivo(): boolean {
  return precioDeclaracion() > 0;
}

/** Mensaje para el usuario si falta el pago; null si puede continuar. */
export async function faltaPago(usuarioId: string, titular: string, anioGravable: number): Promise<string | null> {
  if (!cobroActivo()) {
    return null;
  }
  const pagado = await obtenerPagos().pagoAprobado(usuarioId, titular.replace(/\D/g, ''), anioGravable);
  return pagado ? null : 'Para descargar o presentar esta declaración, primero completa el pago.';
}

/** La URL pública de la app: detrás del túnel, la del request no sirve para volver desde Wompi. */
export function urlPublica(request: Request): string {
  return (process.env['URL_PUBLICA'] ?? new URL(request.url).origin).replace(/\/$/, '');
}
