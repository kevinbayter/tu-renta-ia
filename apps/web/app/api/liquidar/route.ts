import { NextResponse } from 'next/server';

import { liquidarEnServidor } from '@/server/liquidacion';

import type { InsumosPerfil } from '@turenta/core';

interface CuerpoLiquidar extends InsumosPerfil {
  /** Cédula del titular: sin ella no se sabe el vencimiento ni la sanción. */
  identificacion?: string;
  seccionalDian?: string;
}

/** Liquida la declaración con el motor determinista. El LLM no participa aquí. */
export async function POST(request: Request): Promise<NextResponse> {
  const { identificacion, seccionalDian, ...insumos } = (await request.json()) as CuerpoLiquidar;
  try {
    return NextResponse.json(liquidarEnServidor(insumos, identificacion ?? null, seccionalDian));
  } catch (error) {
    const mensaje = error instanceof Error ? error.message : 'Error liquidando la declaración';
    return NextResponse.json({ error: mensaje }, { status: 422 });
  }
}
