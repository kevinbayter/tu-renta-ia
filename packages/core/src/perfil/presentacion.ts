import { fechaVencimiento, liquidarDeclaracion, obtenerConstantes } from '@turenta/motor-fiscal';
import type { PerfilFiscal, PresentacionInput, ResultadoDeclaracion } from '@turenta/motor-fiscal';

import { obligadoADeclarar, umbralesObligadoADeclarar } from '../exogena/interpretar';

import type { RespuestasEntrevista } from './respuestas';
import type { ExogenaParseada } from '../exogena/tipos';

/**
 * Liquida con la casilla 135: si la declaración ya está vencida y la persona
 * estaba obligada, la sanción por extemporaneidad entra al saldo. Sin
 * identificación no hay vencimiento que aplicar y se liquida como a tiempo.
 */
export interface DatosPresentacion {
  identificacion: string;
  /** YYYY-MM-DD, hora de Colombia. */
  fechaPresentacion: string;
  /** Dirección seccional del RUT (casilla 12): algunas tuvieron plazos especiales. */
  seccionalDian?: string;
}

const PATRIMONIO_UVT = 4500;
const INGRESOS_UVT = 1400;

export function liquidarConPresentacion(
  perfil: PerfilFiscal,
  exogena: ExogenaParseada,
  respuestas: RespuestasEntrevista,
  datos: DatosPresentacion | null,
): ResultadoDeclaracion {
  const titular = datos?.identificacion.replace(/\D/g, '');
  const consultante = exogena.identificacionConsultante?.replace(/\D/g, '');
  if (consultante && titular && consultante !== titular) {
    throw new Error('La exógena pertenece a otro titular. Sustituye el archivo antes de calcular.');
  }
  if (respuestas.actuacionDian === 'emplazamiento') {
    throw new Error('La presentación tras un emplazamiento requiere revisión profesional (art. 642).');
  }
  const aTiempo = liquidarDeclaracion(perfil);
  if (!datos || datos.identificacion.replace(/\D/g, '').length < 2) {
    return aTiempo;
  }
  const presentacion = presentacionDe(perfil, aTiempo, exogena, respuestas, datos);
  return liquidarDeclaracion({ ...perfil, presentacion });
}

function presentacionDe(
  perfil: PerfilFiscal,
  aTiempo: ResultadoDeclaracion,
  exogena: ExogenaParseada,
  respuestas: RespuestasEntrevista,
  datos: DatosPresentacion,
): PresentacionInput {
  const c = obtenerConstantes(perfil.anioGravable);
  return {
    fechaPresentacion: datos.fechaPresentacion,
    fechaVencimiento: fechaVencimiento(datos.identificacion, c, datos.seccionalDian),
    obligadoADeclarar: respuestas.responsableIva === 1 || estabaObligado(aTiempo, exogena, c.uvt),
    uvtVigente: c.uvtAnioDeclaracion,
    patrimonioLiquidoAnterior: respuestas.patrimonioLiquidoAnterior ?? 0,
    reduccion640: reduccionDe(respuestas),
  };
}

/** Lo que reporta la exógena o lo que resulta de la propia declaración (arts. 592-594-3). */
function estabaObligado(r: ResultadoDeclaracion, exogena: ExogenaParseada, uvt: number): boolean {
  const umbrales = umbralesObligadoADeclarar(uvt, PATRIMONIO_UVT, INGRESOS_UVT);
  const ingresosDeclarados =
    (r.casillas['32'] ?? 0) +
    (r.casillas['43'] ?? 0) +
    (r.casillas['58'] ?? 0) +
    (r.casillas['74'] ?? 0) +
    (r.casillas['99'] ?? 0) +
    (r.casillas['107'] ?? 0) +
    (r.casillas['108'] ?? 0) +
    (r.casillas['112'] ?? 0);
  const propios = { ...exogena.topes, ingresos: Math.max(exogena.topes.ingresos, ingresosDeclarados) };
  return obligadoADeclarar({ ...propios, patrimonio: Math.max(exogena.topes.patrimonio, r.patrimonioBruto) }, umbrales);
}

/** Art. 640: 50% sin la misma infracción en los dos años previos; 75% si fue hace más de un año. */
function reduccionDe(r: RespuestasEntrevista): PresentacionInput['reduccion640'] {
  if (r.actuacionDian !== 'ninguna') {
    return 'ninguna';
  }
  if (r.extemporaneaUltimosDosAnios === 0) {
    return 'cincuenta';
  }
  return r.extemporaneaUltimosDosAnios === 1 && r.extemporaneaUltimoAnio === 0 ? 'setenta_y_cinco' : 'ninguna';
}
