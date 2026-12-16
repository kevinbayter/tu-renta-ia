'use client';

import { saldoAFavorAnterior } from '@turenta/core';
import { fechaVencimiento, obtenerConstantes, requiereSeccional } from '@turenta/motor-fiscal';

import { hoyEnColombia } from '@/lib/insumos';
import { useDeclaracion } from '@/lib/store';
import { formatearPesos } from '@/lib/tipos';

import type { RespuestasEntrevista } from '@/lib/tipos';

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

export function PresentacionTardia() {
  const identificacion = useDeclaracion((s) => s.declarante.identificacion);
  const r = useDeclaracion((s) => s.respuestas);
  const actualizar = useDeclaracion((s) => s.actualizarRespuestas);
  const exogena = useDeclaracion((s) => s.documentos.find((d) => d.tipo === 'exogena'));
  const saldo = exogena ? saldoAFavorAnterior(exogena.exogena) : 0;
  const vence = vencimiento(identificacion, r.seccionalDian);
  const aplicaCalendario = vence && requiereSeccional(identificacion, obtenerConstantes(2025));
  const pendiente = aplicaCalendario && !r.seccionalDian;
  const tarde = vence && hoyEnColombia() > vence;
  return (
    <div className="mt-4 space-y-3 rounded-2xl border border-borde bg-card p-4">
      <p className="font-semibold">Datos para la presentación</p>
      {saldo > 0 && (
        <Pregunta
          texto={`¿Confirmas que el saldo de ${formatearPesos(saldo)} de 2024 está disponible para aplicarlo en su totalidad y que no solicitaste devolución ni compensación? Si eliges «No», se aplicarán $0.`}
          valor={r.imputarSaldoAnterior}
          alCambiar={(v) => actualizar({ imputarSaldoAnterior: v })}
        />
      )}
      {aplicaCalendario && (
        <label className="block text-sm">
          Seccional del domicilio fiscal al 10 de agosto de 2026 (casilla 12 del RUT)
          <select
            value={r.seccionalDian ?? ''}
            onChange={(e) => actualizar({ seccionalDian: e.target.value })}
            className="mt-1 h-11 w-full rounded-xl border border-borde bg-background px-3"
          >
            <option value="">Selecciona la seccional</option>
            <option value="otra">Otra</option>
            {SECCIONALES_CON_PLAZO_ESPECIAL.map(([codigo, nombre]) => (
              <option key={codigo} value={codigo}>{nombre}</option>
            ))}
          </select>
        </label>
      )}
      {vence && !pendiente && (
        <p className="text-sm">Tu plazo {tarde ? 'venció' : 'vence'} el {fechaLegible(vence)}.</p>
      )}
      {tarde && !pendiente && <DatosSancion />}
    </div>
  );
}

function DatosSancion() {
  const r = useDeclaracion((s) => s.respuestas);
  const actualizar = useDeclaracion((s) => s.actualizarRespuestas);
  return (
    <>
      <p className="text-xs text-texto-suave">
        Si estabas obligado a declarar, calculamos la sanción por presentar tarde.
      </p>
      <Pregunta
        texto="¿Eras responsable de IVA al 31 de diciembre de 2025?"
        valor={r.responsableIva}
        alCambiar={(v) => actualizar({ responsableIva: v })}
      />
      <label className="block text-sm">
        ¿Qué actuación ha realizado la DIAN por esta declaración?
        <select
          className="mt-1 h-11 w-full rounded-xl border border-borde bg-background px-3"
          value={r.actuacionDian ?? ''}
          onChange={(e) => actualizar({ actuacionDian: e.target.value as NonNullable<RespuestasEntrevista['actuacionDian']> })}
        >
          <option value="" disabled>Selecciona una opción</option>
          <option value="ninguna">Ninguna de las siguientes</option>
          <option value="pliego_o_requerimiento">Pliego de cargos o requerimiento especial</option>
          <option value="emplazamiento">Emplazamiento por no declarar</option>
        </select>
      </label>
      {r.actuacionDian === 'emplazamiento' && (
        <p role="alert" className="text-sm text-error">Este caso requiere revisión profesional antes de presentar.</p>
      )}
      {r.actuacionDian === 'ninguna' && (
        <Pregunta
          texto="¿Incurriste en la misma infracción de presentación tardía en los dos años anteriores a esta infracción?"
          valor={r.extemporaneaUltimosDosAnios}
          alCambiar={(v) => actualizar({ extemporaneaUltimosDosAnios: v })}
        />
      )}
      {r.actuacionDian === 'ninguna' && r.extemporaneaUltimosDosAnios === 1 && (
        <Pregunta
          texto="¿Ocurrió dentro del año anterior a esta infracción?"
          valor={r.extemporaneaUltimoAnio}
          alCambiar={(v) => actualizar({ extemporaneaUltimoAnio: v })}
        />
      )}
    </>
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
              name={props.texto}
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
