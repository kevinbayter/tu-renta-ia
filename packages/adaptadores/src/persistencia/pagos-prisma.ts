import { PrismaPg } from '@prisma/adapter-pg';

import { siguienteEstado } from '@turenta/core';
import type { EstadoPago, PagoNuevo, PagoRegistrado, PagosPort, TransaccionPasarela } from '@turenta/core';

import { PrismaClient } from './generado/client';

interface FilaPago {
  referencia: string;
  titularIdentificacion: string;
  anioGravable: number;
  montoCentavos: number;
  estado: string;
  medio: string;
  creadoEn: Date;
  actualizadoEn: Date;
}

const CAMPOS: Record<keyof FilaPago, true> = {
  referencia: true,
  titularIdentificacion: true,
  anioGravable: true,
  montoCentavos: true,
  estado: true,
  medio: true,
  creadoEn: true,
  actualizadoEn: true,
};

function aPago(fila: FilaPago): PagoRegistrado {
  return {
    ...fila,
    estado: fila.estado as EstadoPago,
    creadoEn: fila.creadoEn.toISOString(),
    actualizadoEn: fila.actualizadoEn.toISOString(),
  };
}

export class PagosPrisma implements PagosPort {
  constructor(private readonly prisma: PrismaClient) {}

  static desdeUrl(connectionString: string): PagosPrisma {
    return new PagosPrisma(new PrismaClient({ adapter: new PrismaPg({ connectionString }) }));
  }

  async crearPago(usuarioId: string, pago: PagoNuevo): Promise<void> {
    await this.prisma.pago.create({ data: { usuarioId, ...pago } });
  }

  async registrarTransaccion(t: TransaccionPasarela): Promise<PagoRegistrado | null> {
    const fila = await this.prisma.pago.findUnique({ where: { referencia: t.referencia }, select: CAMPOS });
    if (!fila || fila.montoCentavos !== t.montoCentavos) {
      return null;
    }
    const estado = siguienteEstado(fila.estado as EstadoPago, t.estado);
    const actualizada = await this.prisma.pago.update({
      where: { referencia: t.referencia },
      data: { estado, transaccionId: t.id, medio: t.medio || fila.medio },
      select: CAMPOS,
    });
    return aPago(actualizada);
  }

  async pagoAprobado(usuarioId: string, titularIdentificacion: string, anioGravable: number): Promise<boolean> {
    const aprobado = await this.prisma.pago.findFirst({
      where: { usuarioId, titularIdentificacion, anioGravable, estado: 'aprobado' },
      select: { referencia: true },
    });
    return aprobado !== null;
  }

  async listarPagos(usuarioId: string): Promise<PagoRegistrado[]> {
    const filas = await this.prisma.pago.findMany({
      where: { usuarioId, estado: { not: 'pendiente' } },
      orderBy: { creadoEn: 'desc' },
      select: CAMPOS,
    });
    return filas.map(aPago);
  }
}
