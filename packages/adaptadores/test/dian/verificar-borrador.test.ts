import { describe, expect, it } from 'vitest';

import { casillasDeLosTextos } from '../../src/dian/lector-pdf-210';
import { casillasQueNoCuadran } from '../../src/dian/verificar-borrador-210';
import { CASILLAS_210 } from '../../src/generacion/formulario210/coordenadas-ag2025';

import type { TextoEnPagina } from '../../src/dian/lector-pdf-210';

/** Textos como los pone MUISCA: cada monto en el sitio de su casilla, un punto desplazado. */
function enSuSitio(valores: Record<string, number>): TextoEnPagina[] {
  return Object.entries(valores).flatMap(([casilla, valor]) => {
    const sitio = CASILLAS_210[casilla];
    return sitio ? [{ texto: valor.toLocaleString('en-US'), x: sitio.xDerecha + 1, y: sitio.y + 1 }] : [];
  });
}

describe('lectura del 210 por casilla', () => {
  it('toma cada monto de su casilla', () => {
    const leidas = casillasDeLosTextos(enSuSitio({ '136': 1_000_000, '137': 0, '29': 308_842_000 }));
    expect(leidas).toMatchObject({ '136': 1_000_000, '137': 0, '29': 308_842_000 });
  });

  it('ignora números fuera de las casillas (encabezado, NIT, número de formulario)', () => {
    const leidas = casillasDeLosTextos([{ texto: '1000000', x: 20, y: 600 }]);
    expect(leidas).toEqual({});
  });
});

describe('verificación antes de firmar', () => {
  const esperadas = { '136': 1_000_000, '137': 0, '29': 50_000_000 };

  it('cuadra cuando cada casilla coincide, ceros incluidos', () => {
    expect(casillasQueNoCuadran(esperadas, casillasDeLosTextos(enSuSitio(esperadas)))).toEqual([]);
  });

  it('no cuadra si el saldo a pagar aparece como saldo a favor', () => {
    const invertido = casillasDeLosTextos(enSuSitio({ '136': 0, '137': 1_000_000, '29': 50_000_000 }));
    expect(casillasQueNoCuadran(esperadas, invertido)).toEqual(['136', '137']);
  });

  it('detecta honorarios y costos inesperados aunque se compensen, y tolera ceros adicionales', () => {
    const pdf = { ...esperadas, '43': 40_000_000, '45': 40_000_000, '46': 0 };
    expect(casillasQueNoCuadran(esperadas, pdf)).toEqual(['43', '45']);
  });

  it('no cuadra si falta leer una casilla', () => {
    const sinLa29 = casillasDeLosTextos(enSuSitio({ '136': 1_000_000, '137': 0 }));
    expect(casillasQueNoCuadran(esperadas, sinLa29)).toEqual(['29']);
  });
});
