'use client';

import { CreditCard } from 'lucide-react';
import { useEffect, useState } from 'react';

import { guardarDeclaracionEnNube } from '@/lib/declaraciones-acciones';
import { useDeclaracion } from '@/lib/store';
import { formatearPesos } from '@/lib/tipos';

interface EstadoPago {
  cobro: boolean;
  precio: number;
  pagado: boolean;
}

/** Sin respuesta del servidor no se bloquea nada: el servidor vuelve a exigir el pago al descargar o presentar. */
export function usePagoDeclaracion(anioGravable: number): EstadoPago {
  const titular = useDeclaracion((s) => s.declarante.identificacion.replace(/\D/g, ''));
  const [estado, setEstado] = useState<EstadoPago>({ cobro: false, precio: 0, pagado: true });
  useEffect(() => {
    const parametros = new URLSearchParams({ titular, anio: String(anioGravable) });
    void fetch(`/api/pagos/estado?${parametros.toString()}`)
      .then((r) => (r.ok ? (r.json() as Promise<EstadoPago>) : null))
      .then((e) => e && setEstado(e))
      .catch(() => null);
  }, [titular, anioGravable]);
  return estado;
}

export function PagoDeclaracion({ precio, anioGravable }: { precio: number; anioGravable: number }) {
  const titular = useDeclaracion((s) => s.declarante.identificacion);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pagar = async () => {
    setEnviando(true);
    setError(null);
    const fallo = await irAPagar(titular, anioGravable);
    if (fallo) {
      setError(fallo);
      setEnviando(false);
    }
  };

  return (
    <div className="mt-4 rounded-3xl border border-primario/30 bg-primario-suave/40 p-5">
      <p className="flex items-center gap-2 font-semibold">
        <CreditCard size={18} className="text-primario" aria-hidden /> Descarga y presenta tu declaración
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-texto-suave">
        Un solo pago de <strong>{formatearPesos(precio)}</strong> (IVA incluido) por esta declaración: el PDF del
        formulario 210 y la presentación ante la DIAN. Pagas con tarjeta, PSE, Nequi o botón Bancolombia a través
        de Wompi.
      </p>
      <button
        type="button"
        onClick={() => void pagar()}
        disabled={enviando}
        className="mt-4 h-13 w-full rounded-2xl bg-primario py-3.5 font-semibold text-white transition hover:bg-primario-oscuro disabled:opacity-40"
      >
        {enviando ? 'Abriendo el pago…' : `Pagar ${formatearPesos(precio)}`}
      </button>
      {error && (
        <p role="alert" className="mt-2 rounded-xl bg-alerta-suave px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Guarda primero: el pago se ata a la declaración guardada de ese titular y año. */
async function irAPagar(titular: string, anioGravable: number): Promise<string | null> {
  const guardada = await guardarDeclaracionEnNube();
  if (!guardada.ok) {
    return guardada.mensaje;
  }
  const respuesta = await fetch('/api/pagos/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ titular, anioGravable }),
  }).catch(() => null);
  const cuerpo = (await respuesta?.json().catch(() => null)) as { url?: string; pagado?: boolean; error?: string } | null;
  if (cuerpo?.pagado) {
    window.location.reload();
    return null;
  }
  if (!cuerpo?.url) {
    return cuerpo?.error ?? 'No pudimos abrir el pago. Intenta de nuevo.';
  }
  window.location.assign(cuerpo.url);
  return null;
}
