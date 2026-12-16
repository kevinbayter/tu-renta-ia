import { getDocumentProxy } from 'unpdf';

import { CASILLAS_210 } from '../generacion/formulario210/coordenadas-ag2025';

/**
 * Lee el 210 de MUISCA casilla por casilla, por su posición en la página:
 * el PDF del portal no rotula los valores, cada uno ocupa el sitio de su
 * casilla. Las posiciones son las del generador (plantilla oficial), que el
 * PDF de MUISCA desplaza un punto hacia arriba y a la derecha.
 */

export interface TextoEnPagina {
  texto: string;
  /** Borde derecho del texto. */
  x: number;
  y: number;
}

const DESPLAZAMIENTO_MUISCA = 1;
const TOLERANCIA_X = 4;
const TOLERANCIA_Y = 3;
const MONTO = /^-?[\d.,]+$/;

export async function casillasDelPdf(datos: Uint8Array): Promise<Record<string, number> | null> {
  const pdf = await getDocumentProxy(datos).catch(() => null);
  const pagina = pdf ? await pdf.getPage(1).catch(() => null) : null;
  const contenido = pagina ? await pagina.getTextContent().catch(() => null) : null;
  if (!contenido) {
    return null;
  }
  const textos = contenido.items.flatMap((item) =>
    'str' in item ? [{ texto: item.str, x: item.transform[4] + item.width, y: item.transform[5] }] : [],
  );
  return casillasDeLosTextos(textos);
}

/** Una casilla solo se toma si en su sitio hay exactamente un monto. */
export function casillasDeLosTextos(textos: TextoEnPagina[]): Record<string, number> {
  const montos = textos.filter((t) => MONTO.test(t.texto.trim()));
  return Object.fromEntries(
    Object.entries(CASILLAS_210).flatMap(([casilla, posicion]) => {
      const enSuSitio = montos.filter((t) => estaEn(t, posicion.xDerecha, posicion.y));
      const unico = enSuSitio.length === 1 ? enSuSitio[0] : undefined;
      return unico ? [[casilla, Number(unico.texto.replace(/[^\d-]/g, ''))]] : [];
    }),
  );
}

function estaEn(t: TextoEnPagina, xDerecha: number, y: number): boolean {
  return (
    Math.abs(t.x - (xDerecha + DESPLAZAMIENTO_MUISCA)) < TOLERANCIA_X &&
    Math.abs(t.y - (y + DESPLAZAMIENTO_MUISCA)) < TOLERANCIA_Y
  );
}
