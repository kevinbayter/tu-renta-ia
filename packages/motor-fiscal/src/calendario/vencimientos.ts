import type { ConstantesAnio } from '../constantes/tipos';

/**
 * Fecha límite para presentar la declaración según los DOS últimos dígitos
 * del documento de identidad (sin dígito de verificación) y, si aplica, la
 * dirección seccional del domicilio fiscal (plazos especiales).
 * Pares: 01-02 → primera fecha, ..., 99-00 → última (el par "00" cierra el calendario).
 */
export function fechaVencimiento(identificacion: string, c: ConstantesAnio, seccional?: string): string {
  const digitos = ultimosDosDigitos(identificacion);
  const indice = indiceDePar(digitos);
  const especial = seccional ? plazoEspecial(c, seccional, indice) : null;
  const fecha = especial ?? c.calendarioVencimientos[indice];
  if (!fecha) {
    throw new Error(`Calendario de vencimientos incompleto para dígitos ${String(digitos).padStart(2, '0')}`);
  }
  return fecha;
}

export function requiereSeccional(identificacion: string, c: ConstantesAnio): boolean {
  const indice = indiceDePar(ultimosDosDigitos(identificacion));
  return c.plazosEspeciales.some((p) => p.calendario[indice] != null);
}

function plazoEspecial(c: ConstantesAnio, seccional: string, indice: number): string | null {
  const codigo = seccional.replace(/\D/g, '').padStart(2, '0');
  const plazo = c.plazosEspeciales.find((p) => p.seccionales.includes(codigo));
  return plazo?.calendario[indice] ?? null;
}

export function ultimosDosDigitos(identificacion: string): number {
  const soloDigitos = identificacion.replace(/\D/g, '');
  if (soloDigitos.length < 2) {
    throw new Error('Identificación inválida: se requieren al menos dos dígitos');
  }
  return Number(soloDigitos.slice(-2));
}

function indiceDePar(digitos: number): number {
  const posicion = digitos === 0 ? 100 : digitos;
  return Math.ceil(posicion / 2) - 1;
}
