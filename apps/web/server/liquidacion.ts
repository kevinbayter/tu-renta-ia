import { construirPerfilFiscal, liquidarConPresentacion } from '@turenta/core';

import { hoyEnColombia } from '@/lib/insumos';

import type { InsumosPerfil } from '@turenta/core';
import type { PerfilFiscal, ResultadoDeclaracion } from '@turenta/motor-fiscal';

/** Única forma de liquidar en la web: la pantalla y la presentación ante la DIAN usan esta. */
export function liquidarEnServidor(
  insumos: InsumosPerfil,
  identificacion: string | null,
  seccionalDian?: string,
): { perfil: PerfilFiscal; resultado: ResultadoDeclaracion } {
  const perfil = construirPerfilFiscal(insumos);
  const datos = identificacion
    ? { identificacion, fechaPresentacion: hoyEnColombia(), ...(seccionalDian ? { seccionalDian } : {}) }
    : null;
  return { perfil, resultado: liquidarConPresentacion(perfil, insumos.exogena, insumos.respuestas, datos) };
}
