import type { RangoTarifa } from './constantes/tipos';

/** Ayuda Renta 2025, hoja «tarifa imporenta». Truncar la base antes de elegir el tramo. */
export function centesimasUvt(pesos: number, uvt: number): number {
  return Math.trunc((pesos * 100) / uvt);
}

/** Las tarifas de los arts. 241 y 254-1 son porcentajes enteros. Truncar el marginal antes de sumar. */
export function tarifaMarginalEnPesos(
  baseCentesimas: number,
  tramo: Pick<RangoTarifa, 'desdeUvt' | 'tarifa' | 'sumarUvt'>,
  uvt: number,
): number {
  const exceso = Math.max(0, baseCentesimas - tramo.desdeUvt * 100);
  const porcentaje = Math.round(tramo.tarifa * 100);
  const marginal = Math.trunc((exceso * porcentaje) / 100);
  return redondearMil(((marginal + tramo.sumarUvt * 100) * uvt) / 100);
}

export function redondearMil(valor: number): number {
  return Math.round(valor / 1000) * 1000;
}

export function pisoMil(valor: number): number {
  return Math.floor(valor / 1000) * 1000;
}
