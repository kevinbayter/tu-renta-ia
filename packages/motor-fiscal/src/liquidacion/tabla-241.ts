import { centesimasUvt, tarifaMarginalEnPesos } from '../redondeo';

import type { ConstantesAnio } from '../constantes/tipos';

/** Casilla 116. Orden de aproximaciones en normativa/ag2025/14-aproximacion-uvt.md. */
export function impuestoTabla241(baseGravable: number, c: ConstantesAnio): number {
  if (baseGravable <= 0) {
    return 0;
  }
  const base = centesimasUvt(baseGravable, c.uvt);
  const rango = c.tabla241.find((r) => base <= r.hastaUvt * 100);
  if (!rango) {
    throw new Error('Tabla art. 241 sin rango aplicable: constantes mal configuradas');
  }
  return tarifaMarginalEnPesos(base, rango, c.uvt);
}
