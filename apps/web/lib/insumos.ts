import type { DocumentoProcesado, RespuestasEntrevista } from './tipos';
import type { ExogenaParseada, InsumosPerfil } from '@turenta/core';

const SIN_EXOGENA: ExogenaParseada = {
  anioGravable: 2025,
  topes: { ingresos: 0, patrimonio: 0, consumoTarjetas: 0, movimientos: 0, compras: 0 },
  filas: [],
};

/**
 * Lo que el motor necesita, sacado del estado de la declaración. Lo usan el
 * navegador para mostrar el cálculo y el servidor para recalcularlo antes de
 * presentar: así lo que se firma es lo que el motor calcula, no lo que llegó.
 */
export function insumosDelEstado(estado: {
  documentos?: DocumentoProcesado[];
  respuestas: RespuestasEntrevista;
}): InsumosPerfil {
  const documentos = estado.documentos ?? [];
  const exogena = documentos.find((d) => d.tipo === 'exogena');
  return {
    anioGravable: 2025,
    exogena: exogena?.tipo === 'exogena' ? exogena.exogena : SIN_EXOGENA,
    certificados220: documentos.flatMap((d) => (d.tipo === 'certificado_220' ? [d.datos] : [])),
    certificadosBancarios: documentos.flatMap((d) => (d.tipo === 'certificado_bancario' ? [d.datos] : [])),
    respuestas: estado.respuestas,
  };
}

/** Fecha de hoy en Colombia (YYYY-MM-DD): el día que cuenta para el vencimiento. */
export function hoyEnColombia(ahora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(ahora);
}
