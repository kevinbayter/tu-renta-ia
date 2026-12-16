import { construirPerfilFiscal, liquidarConPresentacion, saldoAFavorAnterior } from '@turenta/core';
import { fechaVencimiento, obtenerConstantes, requiereSeccional } from '@turenta/motor-fiscal';

import { hoyEnColombia } from '@/lib/insumos';

import type { InsumosPerfil, RespuestasEntrevista } from '@turenta/core';
import type { PerfilFiscal, ResultadoDeclaracion } from '@turenta/motor-fiscal';

function validarDocumentos(insumos: InsumosPerfil, titular: string): void {
  const { anioGravable, certificadosBancarios, exogena, respuestas } = insumos;
  if (certificadosBancarios.some((c) => c.anioGravable !== anioGravable)) {
    throw new Error('Hay un certificado bancario de otro año. Retíralo o sustitúyelo en Documentos.');
  }
  const consultante = exogena.identificacionConsultante?.replace(/\D/g, '');
  if (consultante && consultante !== titular) {
    throw new Error('La exógena pertenece a otro titular. Sustituye el archivo antes de calcular.');
  }
  if (exogena.anioGravable !== anioGravable) {
    throw new Error('La exógena es de otro año gravable. Sustituye el archivo antes de calcular.');
  }
  if (saldoAFavorAnterior(exogena) > 0 && !esRespuesta(respuestas.imputarSaldoAnterior)) {
    throw new Error('Confirma si puedes aplicar el saldo a favor del año anterior.');
  }
}

function esRespuesta(valor: unknown): boolean {
  return valor === 0 || valor === 1;
}

function validarPresentacionTardia(r: RespuestasEntrevista): void {
  if (!esRespuesta(r.responsableIva)) {
    throw new Error('Indica si eras responsable de IVA al cierre de 2025.');
  }
  if (r.actuacionDian === 'emplazamiento') {
    throw new Error('La presentación tras un emplazamiento requiere revisión profesional (art. 642).');
  }
  if (r.actuacionDian === 'pliego_o_requerimiento') {
    return;
  }
  if (r.actuacionDian !== 'ninguna') {
    throw new Error('Confirma si hubo actuaciones de la DIAN por esta declaración.');
  }
  if (!esRespuesta(r.extemporaneaUltimosDosAnios) ||
      (r.extemporaneaUltimosDosAnios === 1 && !esRespuesta(r.extemporaneaUltimoAnio))) {
    throw new Error('Completa el historial de presentaciones tardías para evaluar la reducción de la sanción.');
  }
}

/** Un mismo cálculo para la revisión, el PDF y la presentación ante la DIAN. */
export function liquidarEnServidor(
  insumos: InsumosPerfil,
  identificacion: string | null,
): { perfil: PerfilFiscal; resultado: ResultadoDeclaracion; vencimiento: string } {
  const titular = identificacion?.replace(/\D/g, '') ?? '';
  if (titular.length < 2) {
    throw new Error('Completa tu identificación para calcular el vencimiento y la sanción si corresponde.');
  }
  validarDocumentos(insumos, titular);
  const { respuestas, exogena } = insumos;
  const constantes = obtenerConstantes(insumos.anioGravable);
  const seccionalDian = respuestas.seccionalDian ?? '';
  const vencimiento = fechaVencimiento(titular, constantes, seccionalDian);
  if (!seccionalDian && requiereSeccional(titular, constantes)) {
    throw new Error('Selecciona la seccional de tu domicilio fiscal al 10 de agosto de 2026.');
  }
  const fechaPresentacion = hoyEnColombia();
  if (fechaPresentacion > vencimiento) {
    validarPresentacionTardia(respuestas);
  }
  const perfil = construirPerfilFiscal(insumos);
  const datos = { identificacion: titular, fechaPresentacion, seccionalDian };
  return { perfil, resultado: liquidarConPresentacion(perfil, exogena, respuestas, datos), vencimiento };
}

export function mismasCasillas(a: Record<string, number>, b: Record<string, number>): boolean {
  const claves = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...claves].every((c) => (a[c] ?? 0) === (b[c] ?? 0));
}
