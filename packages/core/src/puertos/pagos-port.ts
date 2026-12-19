/**
 * Cobro por declaración: un pago aprobado por titular y año gravable habilita
 * descargar el PDF y presentar ante la DIAN. La pasarela concreta (Wompi) vive
 * en adaptadores; aquí solo el contrato.
 */

export type EstadoPago = 'pendiente' | 'aprobado' | 'rechazado' | 'anulado' | 'error';

export interface OrdenDePago {
  referencia: string;
  montoCentavos: number;
  email: string;
  /** A dónde vuelve el navegador al terminar en la pasarela. */
  urlRetorno: string;
}

/** Lo que la pasarela dice de una transacción, ya verificado. */
export interface TransaccionPasarela {
  id: string;
  referencia: string;
  estado: EstadoPago;
  montoCentavos: number;
  medio: string;
}

export interface PasarelaPagosPort {
  urlDeCheckout(orden: OrdenDePago): string;
  /** Consulta directa a la pasarela; null si no existe. */
  consultarTransaccion(id: string): Promise<TransaccionPasarela | null>;
  /** null si la firma del evento no es válida o no es de una transacción. */
  leerEvento(cuerpo: unknown, checksumCabecera: string | null): TransaccionPasarela | null;
}

export interface PagoRegistrado {
  referencia: string;
  titularIdentificacion: string;
  anioGravable: number;
  montoCentavos: number;
  estado: EstadoPago;
  medio: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface PagoNuevo {
  referencia: string;
  titularIdentificacion: string;
  anioGravable: number;
  montoCentavos: number;
}

export interface PagosPort {
  crearPago(usuarioId: string, pago: PagoNuevo): Promise<void>;
  /**
   * Aplica lo que reporta la pasarela al pago con esa referencia. Ignora la
   * transacción si el monto no coincide: nadie paga menos editando la URL.
   */
  registrarTransaccion(transaccion: TransaccionPasarela): Promise<PagoRegistrado | null>;
  pagoAprobado(usuarioId: string, titularIdentificacion: string, anioGravable: number): Promise<boolean>;
  listarPagos(usuarioId: string): Promise<PagoRegistrado[]>;
}
