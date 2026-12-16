/**
 * Verificar contra el PDF del borrador, que es EXACTAMENTE lo que se va a
 * firmar. Es más rápido que recorrer las 15 secciones y más fuerte como
 * prueba: mira el documento, no una pantalla intermedia del portal.
 *
 * Se compara casilla por casilla, ceros incluidos: un saldo a pagar que
 * aparece como saldo a favor no cuadra. Si el PDF no se puede leer o falta una
 * sola casilla, no se firma: se vuelve al formulario y se recorre completo.
 */

import { CASILLAS_210 as CASILLAS_EN_EL_PDF } from '../generacion/formulario210/coordenadas-ag2025';

import { pulsarAccion } from './entrada-editor-210';
import { casillasDelPdf } from './lector-pdf-210';

import type { Page } from 'playwright';

export type Veredicto = 'coincide' | 'difiere' | 'sin_pdf';

const VER_BORRADOR = /^\s*Ver borrador\s*$/;
const VER_FIRMADA = /^\s*Ver declaraci[oó]n firmada\s*$/i;
const ESPERA_PDF_MS = 20_000;

/**
 * 140: marca informativa que el portal pone por su cuenta (art. 336-1).
 * 980: pago total, lo llena el portal al generar el recibo; la 136 ya se compara.
 */
const NO_COMPARADAS = new Set(['140', '980']);

export async function verificarBorradorEnPdf(
  editor: Page,
  casillas: Record<string, number>,
  esperaMs: number,
  estado: 'borrador' | 'firmada' = 'borrador',
): Promise<Veredicto> {
  const datos = await pdfDelBorrador(editor, esperaMs, estado === 'firmada' ? VER_FIRMADA : VER_BORRADOR);
  const leidas = datos ? await casillasDelPdf(datos) : null;
  if (!leidas || Object.keys(leidas).length === 0) {
    return 'sin_pdf';
  }
  return casillasQueNoCuadran(casillas, leidas).length === 0 ? 'coincide' : 'difiere';
}

/** Las secciones que el motor omite deben quedar en cero. Un campo esperado ilegible también difiere. */
export function casillasQueNoCuadran(casillas: Record<string, number>, leidas: Record<string, number>): string[] {
  return [...new Set([...Object.keys(casillas), ...Object.keys(leidas)])]
    .filter((c) => !NO_COMPARADAS.has(c) && c in CASILLAS_EN_EL_PDF)
    .filter((c) => leidas[c] !== (casillas[c] ?? 0));
}

/** "Ver borrador" abre el PDF en otra pestaña o lo descarga: se aceptan ambas. */
async function pdfDelBorrador(editor: Page, esperaMs: number, accion: RegExp): Promise<Uint8Array | null> {
  const descarga = editor.waitForEvent('download', { timeout: ESPERA_PDF_MS }).catch(() => null);
  const pestana = editor.context().waitForEvent('page', { timeout: ESPERA_PDF_MS }).catch(() => null);
  if (!(await pulsarAccion(editor, accion, esperaMs))) {
    return null;
  }
  const archivo = await descarga;
  const ruta = archivo ? await archivo.path() : null;
  return ruta ? leerArchivo(ruta) : descargarDesdeLaPestana(editor, await pestana);
}

async function descargarDesdeLaPestana(editor: Page, pagina: Page | null): Promise<Uint8Array | null> {
  if (!pagina) {
    return null;
  }
  await pagina.waitForLoadState('domcontentloaded').catch(() => null);
  const url = pagina.url();
  if (!url.startsWith('http')) {
    return null;
  }
  const respuesta = await editor.context().request.get(url).catch(() => null);
  const cuerpo = respuesta ? await respuesta.body().catch(() => null) : null;
  return cuerpo ? new Uint8Array(cuerpo) : null;
}

async function leerArchivo(ruta: string): Promise<Uint8Array | null> {
  const { readFile } = await import('node:fs/promises');
  return readFile(ruta)
    .then((datos) => new Uint8Array(datos))
    .catch(() => null);
}
