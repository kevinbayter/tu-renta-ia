import { redondearMil } from '../redondeo';

import type { PresentacionInput } from '../modelo/tipos';

/**
 * Sanción por extemporaneidad sin emplazamiento (arts. 641, 639 y 640 E.T.).
 * Respaldo: normativa/ag2025/13-extemporaneidad.md. Los intereses de mora no
 * van en el 210: se liquidan al pagar (recibo 490).
 */

export interface BaseSancion {
  /** Casilla 129. */
  impuestoACargo: number;
  ingresosBrutos: number;
  /** Total saldo a favor antes de la sanción (casilla 137 sin sanción). */
  saldoAFavor: number;
}

const POR_MES_SOBRE_IMPUESTO = 0.05;
const POR_MES_SOBRE_INGRESOS = 0.005;
const TOPE_SOBRE_INGRESOS = 0.05;
/** Con saldo a favor, el tope es el doble de ese saldo. */
const TOPE_SOBRE_SALDO_A_FAVOR = 2;
const POR_MES_SOBRE_PATRIMONIO = 0.01;
const TOPE_SOBRE_PATRIMONIO = 0.1;
const TOPE_UVT = 2500;
const MINIMA_UVT = 10;
/** Art. 640: la sanción queda en el 50% o el 75% de la plena. */
const REDUCCION: Record<PresentacionInput['reduccion640'], number> = {
  ninguna: 1,
  cincuenta: 0.5,
  setenta_y_cinco: 0.75,
};

export function sancionExtemporaneidad(presentacion: PresentacionInput | undefined, base: BaseSancion): number {
  if (!presentacion?.obligadoADeclarar) {
    return 0;
  }
  const meses = mesesDeRetardo(presentacion.fechaVencimiento, presentacion.fechaPresentacion);
  if (meses === 0) {
    return 0;
  }
  const plena = sancionPlena(meses, base, presentacion);
  const minima = MINIMA_UVT * presentacion.uvtVigente;
  // Art. 639: la mínima incluye las sanciones reducidas, así que se aplica después del 640.
  return redondearMil(Math.max(minima, plena * REDUCCION[presentacion.reduccion640]));
}

function sancionPlena(meses: number, base: BaseSancion, p: PresentacionInput): number {
  const limite = base.saldoAFavor > 0 ? base.saldoAFavor * TOPE_SOBRE_SALDO_A_FAVOR : TOPE_UVT * p.uvtVigente;
  if (base.impuestoACargo > 0) {
    return Math.min(base.impuestoACargo * POR_MES_SOBRE_IMPUESTO * meses, base.impuestoACargo);
  }
  if (base.ingresosBrutos > 0) {
    const maximo = Math.min(base.ingresosBrutos * TOPE_SOBRE_INGRESOS, limite);
    return Math.min(base.ingresosBrutos * POR_MES_SOBRE_INGRESOS * meses, maximo);
  }
  const patrimonio = Math.max(0, p.patrimonioLiquidoAnterior);
  const maximo = Math.min(patrimonio * TOPE_SOBRE_PATRIMONIO, limite);
  return Math.min(patrimonio * POR_MES_SOBRE_PATRIMONIO * meses, maximo);
}

/** Meses o fracción de mes calendario contados desde el día siguiente al vencimiento. */
export function mesesDeRetardo(vencimiento: string, presentacion: string): number {
  const v = aFecha(vencimiento);
  const p = aFecha(presentacion);
  if (p <= v) {
    return 0;
  }
  let meses = 0;
  let corte = v;
  while (corte < p) {
    meses += 1;
    corte = sumarUnMes(v, meses);
  }
  return meses;
}

function aFecha(iso: string): Date {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!partes) {
    throw new Error(`Fecha inválida: ${iso}`);
  }
  return new Date(Date.UTC(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3])));
}

/** Mismo día del mes siguiente; si no existe (31 → 30), el último día de ese mes. */
function sumarUnMes(desde: Date, meses: number): Date {
  const destino = new Date(Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth() + meses, 1));
  const ultimoDia = new Date(Date.UTC(destino.getUTCFullYear(), destino.getUTCMonth() + 1, 0)).getUTCDate();
  destino.setUTCDate(Math.min(desde.getUTCDate(), ultimoDia));
  return destino;
}
