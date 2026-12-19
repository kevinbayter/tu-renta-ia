import type { EstadoPago } from '../puertos/pagos-port';

/**
 * Los eventos de la pasarela pueden llegar desordenados o repetidos: un
 * PENDING tardío no deshace un pago aprobado. Lo aprobado solo cambia si se
 * anula; lo demás final no vuelve a pendiente.
 */
export function siguienteEstado(actual: EstadoPago, reportado: EstadoPago): EstadoPago {
  if (actual === 'aprobado') {
    return reportado === 'anulado' ? 'anulado' : 'aprobado';
  }
  if (reportado === 'pendiente') {
    return actual;
  }
  return reportado;
}

/** Referencia única e inadivinable; el año y el titular viven en la fila, no aquí. */
export function referenciaDePago(anioGravable: number, aleatorio: string): string {
  return `TR${String(anioGravable)}-${aleatorio.replace(/[^A-Za-z0-9]/g, '').slice(0, 24)}`;
}

export function pesosACentavos(pesos: number): number {
  return Math.round(pesos) * 100;
}
