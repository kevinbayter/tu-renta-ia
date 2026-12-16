import type { Certificado220Extraido } from '@turenta/shared';

export interface RevisionCertificados220 {
  /** Los que entran a la declaración: del año gravable y sin copias repetidas. */
  validos: Certificado220Extraido[];
  /** Copias de un certificado que ya se cargó: se cuentan una sola vez. */
  duplicados: Certificado220Extraido[];
  /** Certificados de otro año gravable: no se usan. */
  deOtroAnio: Certificado220Extraido[];
}

/**
 * El mismo 220 subido dos veces duplicaría el salario, y uno de otro año
 * metería ingresos ajenos a la declaración. Se depuran antes de liquidar.
 */
export function revisarCertificados220(
  certificados: Certificado220Extraido[],
  anioGravable: number,
): RevisionCertificados220 {
  const deOtroAnio = certificados.filter((c) => c.anioGravable !== anioGravable);
  const vistos = new Set<string>();
  const validos: Certificado220Extraido[] = [];
  const duplicados: Certificado220Extraido[] = [];
  for (const cert of certificados.filter((c) => c.anioGravable === anioGravable)) {
    const huella = huellaDe(cert);
    (vistos.has(huella) ? duplicados : validos).push(cert);
    vistos.add(huella);
  }
  return { validos, duplicados, deOtroAnio };
}

function huellaDe(c: Certificado220Extraido): string {
  return [
    c.nitRetenedor.replace(/\D/g, ''),
    c.periodoInicio,
    c.periodoFin,
    c.totalIngresosBrutos,
    c.retencionFuente,
  ].join('|');
}
