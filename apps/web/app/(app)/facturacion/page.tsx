import { Receipt } from 'lucide-react';
import Link from 'next/link';

import { formatearPesos } from '@/lib/tipos';
import { obtenerPagos } from '@/server/composicion';
import { cobroActivo } from '@/server/pagos';
import { leerSesion } from '@/server/sesion';

import type { EstadoPago, PagoRegistrado } from '@turenta/core';

export const dynamic = 'force-dynamic';

const ESTADOS: Record<EstadoPago, string> = {
  aprobado: 'Aprobado',
  pendiente: 'En proceso',
  rechazado: 'Rechazado',
  anulado: 'Anulado',
  error: 'Con error',
};

async function pagosDelUsuario(): Promise<PagoRegistrado[]> {
  const sesion = await leerSesion().catch(() => null);
  return sesion ? obtenerPagos().listarPagos(sesion.usuarioId).catch(() => []) : [];
}

export default async function PaginaFacturacion() {
  const pagos = await pagosDelUsuario();
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold">Facturación</h1>
      <p className="mt-1 text-sm text-texto-suave">Historial de tus pagos en TuRenta AI.</p>
      {pagos.length === 0 ? <SinPagos /> : <ListaPagos pagos={pagos} />}
    </main>
  );
}

function ListaPagos({ pagos }: { pagos: PagoRegistrado[] }) {
  return (
    <ul className="mt-6 divide-y divide-borde rounded-3xl border border-borde bg-card">
      {pagos.map((p) => (
        <li key={p.referencia} className="flex items-center justify-between gap-3 px-5 py-4 text-sm">
          <span>
            <span className="block font-semibold">Declaración {p.anioGravable} · cédula {p.titularIdentificacion}</span>
            <span className="text-xs text-texto-suave">
              {new Date(p.creadoEn).toLocaleDateString('es-CO')} · {p.referencia}
            </span>
          </span>
          <span className="text-right">
            <span className="block font-mono">{formatearPesos(p.montoCentavos / 100)}</span>
            <span className="text-xs text-texto-suave">{ESTADOS[p.estado]}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function SinPagos() {
  return (
    <section className="mt-6 flex flex-col items-center rounded-3xl border border-borde bg-card px-6 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primario-suave text-primario" aria-hidden>
        <Receipt size={26} />
      </span>
      <h2 className="mt-4 text-lg font-semibold">No tienes pagos todavía</h2>
      <p className="mt-1 max-w-sm text-sm text-texto-suave">
        {cobroActivo()
          ? 'Cuando pagues una declaración, aquí verás cada cobro con su referencia.'
          : 'Estás en el Plan Beta gratuito, así que no hay facturas.'}
      </p>
      <Link href="/plan" className="mt-5 rounded-xl bg-primario-suave px-4 py-2 text-sm font-semibold text-primario">
        Ver mi plan
      </Link>
    </section>
  );
}
