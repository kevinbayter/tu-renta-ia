import { createHash, timingSafeEqual } from 'node:crypto';

import type { EstadoPago, OrdenDePago, PasarelaPagosPort, TransaccionPasarela } from '@turenta/core';

/**
 * Wompi (Bancolombia), Web Checkout: el pago ocurre en la página de Wompi y
 * aquí solo se firma la orden y se verifican sus respuestas.
 * https://docs.wompi.co/docs/colombia/widget-checkout-web/
 * https://docs.wompi.co/docs/colombia/eventos/
 */

export interface ConfigWompi {
  llavePublica: string;
  llavePrivada: string;
  secretoIntegridad: string;
  secretoEventos: string;
}

type Fetch = typeof fetch;

const CHECKOUT = 'https://checkout.wompi.co/p/';
const MONEDA = 'COP';

const ESTADOS: Record<string, EstadoPago> = {
  PENDING: 'pendiente',
  APPROVED: 'aprobado',
  DECLINED: 'rechazado',
  VOIDED: 'anulado',
  ERROR: 'error',
};

export function sha256(texto: string): string {
  return createHash('sha256').update(texto, 'utf8').digest('hex');
}

/** Las llaves de pruebas empiezan por pub_test / prv_test y van al sandbox. */
export function urlApiWompi(llavePublica: string): string {
  return llavePublica.startsWith('pub_prod_') ? 'https://production.wompi.co/v1' : 'https://sandbox.wompi.co/v1';
}

export class PasarelaWompi implements PasarelaPagosPort {
  constructor(
    private readonly config: ConfigWompi,
    private readonly pedir: Fetch = fetch,
  ) {}

  urlDeCheckout(orden: OrdenDePago): string {
    const firma = sha256(`${orden.referencia}${String(orden.montoCentavos)}${MONEDA}${this.config.secretoIntegridad}`);
    const parametros = new URLSearchParams({
      'public-key': this.config.llavePublica,
      currency: MONEDA,
      'amount-in-cents': String(orden.montoCentavos),
      reference: orden.referencia,
      'signature:integrity': firma,
      'redirect-url': orden.urlRetorno,
      'customer-data:email': orden.email,
    });
    return `${CHECKOUT}?${parametros.toString()}`;
  }

  async consultarTransaccion(id: string): Promise<TransaccionPasarela | null> {
    const respuesta = await this.pedir(`${urlApiWompi(this.config.llavePublica)}/transactions/${encodeURIComponent(id)}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${this.config.llavePrivada}` },
    });
    if (respuesta.status === 404) {
      return null;
    }
    if (!respuesta.ok) {
      throw new Error(`Wompi respondió ${String(respuesta.status)} al consultar la transacción`);
    }
    const cuerpo = (await respuesta.json()) as { data?: unknown };
    return transaccionDe(cuerpo.data);
  }

  leerEvento(cuerpo: unknown, checksumCabecera: string | null): TransaccionPasarela | null {
    const evento = cuerpo as EventoWompi | null;
    if (evento?.event !== 'transaction.updated' || !evento.data || !evento.signature) {
      return null;
    }
    const checksum = checksumCabecera ?? evento.signature.checksum ?? '';
    if (!firmaValida(evento, checksum, this.config.secretoEventos)) {
      return null;
    }
    return transaccionDe(evento.data.transaction);
  }
}

interface EventoWompi {
  event?: string;
  data?: { transaction?: unknown } & Record<string, unknown>;
  signature?: { properties?: string[]; checksum?: string };
  timestamp?: number;
}

/** SHA256(valores de signature.properties en orden + timestamp + secreto de eventos). */
function firmaValida(evento: EventoWompi, checksum: string, secreto: string): boolean {
  const propiedades = evento.signature?.properties ?? [];
  if (propiedades.length === 0 || typeof evento.timestamp !== 'number') {
    return false;
  }
  const valores = propiedades.map((ruta) => texto(valorEn(evento.data, ruta)));
  const esperado = sha256(`${valores.join('')}${String(evento.timestamp)}${secreto}`);
  return igualesSinFiltrarTiempo(esperado, checksum.toLowerCase());
}

function valorEn(objeto: unknown, ruta: string): unknown {
  return ruta.split('.').reduce<unknown>((actual, clave) => (actual as Record<string, unknown> | undefined)?.[clave], objeto);
}

function texto(valor: unknown): string {
  return typeof valor === 'string' || typeof valor === 'number' ? String(valor) : '';
}

function igualesSinFiltrarTiempo(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function transaccionDe(dato: unknown): TransaccionPasarela | null {
  const t = dato as Record<string, unknown> | undefined;
  const estado = ESTADOS[texto(t?.['status'])];
  if (!t || typeof t['id'] !== 'string' || typeof t['reference'] !== 'string' || !estado) {
    return null;
  }
  return {
    id: t['id'],
    referencia: t['reference'],
    estado,
    montoCentavos: Number(t['amount_in_cents'] ?? 0),
    medio: texto(t['payment_method_type']),
  };
}

/** Sin las cuatro llaves no hay cobro: la app sigue gratis, como en la beta. */
export function crearPasarelaDesdeEnv(env: Record<string, string | undefined>): PasarelaWompi | null {
  const config = {
    llavePublica: env['WOMPI_LLAVE_PUBLICA'] ?? '',
    llavePrivada: env['WOMPI_LLAVE_PRIVADA'] ?? '',
    secretoIntegridad: env['WOMPI_SECRETO_INTEGRIDAD'] ?? '',
    secretoEventos: env['WOMPI_SECRETO_EVENTOS'] ?? '',
  };
  return Object.values(config).every((v) => v !== '') ? new PasarelaWompi(config) : null;
}
