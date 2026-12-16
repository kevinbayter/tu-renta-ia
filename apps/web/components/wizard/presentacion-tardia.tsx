'use client';

import { fechaVencimiento, obtenerConstantes } from '@turenta/motor-fiscal';

import { hoyEnColombia } from '@/lib/insumos';
import { useDeclaracion } from '@/lib/store';

/** Seccionales del Decreto 1226 de 2026 (casilla 12 del RUT). */
const SECCIONALES_CON_PLAZO_ESPECIAL: [string, string][] = [
  ['05', 'Cali'],
  ['15', 'Palmira'],
  ['21', 'Tuluá'],
  ['35', 'Buenaventura'],
  ['16', 'Pereira'],
  ['01', 'Armenia'],
  ['10', 'Manizales'],
  ['18', 'Quibdó'],
  ['17', 'Popayán'],
];

/**
 * Solo aparece si la declaración ya está vencida: lo que hace falta para
 * calcular bien la sanción por extemporaneidad (casilla 135).
 */
export function PresentacionTardia() {
  const identificacion = useDeclaracion((s) => s.declarante.identificacion);
  const respuestas = useDeclaracion((s) => s.respuestas);
  const actualizar = useDeclaracion((s) => s.actualizarRespuestas);
  const vence = vencimiento(identificacion, respuestas.seccionalDian);
  if (!vence || hoyEnColombia() <= vence) {
    return null;
  }
  return (
    <div className="mt-4 space-y-3 rounded-2xl border border-borde bg-card p-4">
      <p className="font-semibold">Tu declaración venció el {fechaLegible(vence)}</p>
      <p className="text-xs text-texto-suave">
        Se puede presentar igual. Si estabas obligado a declarar, incluimos la sanción por extemporaneidad.
      </p>
      <label className="block text-sm">
        <span className="text-xs font-medium text-texto-suave">Seccional de tu RUT (casilla 12)</span>
        <select
          value={respuestas.seccionalDian ?? ''}
          onChange={(e) => actualizar({ seccionalDian: e.target.value })}
          className="mt-1 h-11 w-full rounded-xl border border-borde bg-background px-3"
        >
          <option value="">Otra</option>
          {SECCIONALES_CON_PLAZO_ESPECIAL.map(([codigo, nombre]) => (
            <option key={codigo} value={codigo}>
              {nombre}
            </option>
          ))}
        </select>
      </label>
      <Pregunta
        texto="¿Presentaste tarde alguna declaración de renta en los últimos dos años?"
        valor={respuestas.extemporaneaUltimosDosAnios}
        alCambiar={(v) => actualizar({ extemporaneaUltimosDosAnios: v })}
      />
      {respuestas.extemporaneaUltimosDosAnios === 1 && (
        <Pregunta
          texto="¿Fue en los últimos doce meses?"
          valor={respuestas.extemporaneaUltimoAnio}
          alCambiar={(v) => actualizar({ extemporaneaUltimoAnio: v })}
        />
      )}
    </div>
  );
}

function vencimiento(identificacion: string, seccional: string | undefined): string | null {
  if (identificacion.replace(/\D/g, '').length < 2) {
    return null;
  }
  return fechaVencimiento(identificacion, obtenerConstantes(2025), seccional);
}

function fechaLegible(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
}

function Pregunta(props: { texto: string; valor: number | undefined; alCambiar: (valor: number) => void }) {
  return (
    <fieldset className="text-sm">
      <legend>{props.texto}</legend>
      <div className="mt-1 flex gap-4">
        {[
          [0, 'No'],
          [1, 'Sí'],
        ].map(([valor, etiqueta]) => (
          <label key={etiqueta} className="flex items-center gap-1">
            <input
              type="radio"
              checked={props.valor === valor}
              onChange={() => props.alCambiar(Number(valor))}
              className="accent-[--primario]"
            />
            {etiqueta}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
