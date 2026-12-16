import type { ResultadoDeclaracion } from '@turenta/motor-fiscal';

type Fila = [etiqueta: string, valor: number, destacar?: boolean];

/** El resumen web y el PDF deben explicar la misma base y los dos anticipos. */
export function desgloseDeclaracion(r: ResultadoDeclaracion): Fila[] {
  const g = r.cedulaGeneral;
  const p = r.cedulaPensiones;
  const dividendos = r.dividendos?.baseParaTabla ?? 0;
  const base = r.casillas['111'] ?? g.rentaLiquidaGravable + (p?.rentaLiquidaGravable ?? 0) + dividendos;
  const filas: Fila[] = [
    ['Ingresos laborales', g.trabajo.ingresosBrutos],
    ['Honorarios', g.honorarios?.ingresosBrutos ?? 0],
    ['Costos de honorarios', -(g.honorarios?.costos ?? 0)],
    ['Aportes a salud y pensión', -g.trabajo.incrngo - (g.honorarios?.incrngo ?? 0)],
    ['Ingresos de capital', g.capital.ingresosBrutos],
    ['Costos de los arriendos', -(g.capital.costosYGastos ?? 0)],
    ['Componente inflacionario', -g.capital.incrngoComponenteInflacionario],
    ['Ingresos no laborales', g.noLaborales?.ingresosBrutos ?? 0],
    ['Costos de ingresos no laborales', -(g.noLaborales?.costosYGastos ?? 0)],
    ['Rentas exentas y deducciones de la cédula general', -g.totalExentasYDeduccionesConFueraDeLimite],
    ['Pensiones', p?.ingresosBrutos ?? 0],
    ['Pensiones no gravadas y exentas', -((p?.incrngo ?? 0) + (p?.rentaExenta ?? 0))],
    ['Dividendos que entran a la base', dividendos],
    ['Renta líquida gravable (111)', base, true],
  ];
  return [...filas, ...liquidacion(r)].filter(([, valor, destacar]) => destacar || valor !== 0);
}

function liquidacion(r: ResultadoDeclaracion): Fila[] {
  const l = r.liquidacion;
  const go = r.gananciasOcasionales;
  return [
    ['Impuesto neto de renta', l.impuestoNetoRenta, true],
    ['Ganancias ocasionales (ventas, herencias, premios)', go?.ingresos ?? 0],
    ['Costos y exenciones de ganancias ocasionales', -((go?.costos ?? 0) + (go?.exentas ?? 0))],
    ['Impuesto de ganancias ocasionales', l.impuestoGananciasOcasionales ?? 0],
    ['Anticipo liquidado el año anterior', -(l.anticipoLiquidadoAnterior ?? 0)],
    ['Saldo a favor de años anteriores', -l.saldoFavorAnterior],
    ['Retenciones que ya te practicaron', -l.retenciones],
    ['Anticipo para el año siguiente', l.anticipoAnioSiguiente],
    ['Sanción por extemporaneidad (135)', l.sanciones ?? 0],
  ];
}
