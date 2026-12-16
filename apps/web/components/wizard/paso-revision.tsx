'use client';

import { documentosEsperados, revisarCertificados220, saldoAFavorAnterior } from '@turenta/core';
import { useState } from 'react';

import { DatosDeclarante } from './datos-declarante';
import { PresentacionTardia } from './presentacion-tardia';
import { insumosDelEstado } from '@/lib/insumos';
import { useDeclaracion } from '@/lib/store';
import { formatearPesos } from '@/lib/tipos';

import type { RespuestasEntrevista, ResultadoDeclaracion } from '@/lib/tipos';
import type { InsumosPerfil } from '@turenta/core';

const CAMPOS_EDITABLES: { campo: keyof RespuestasEntrevista; etiqueta: string }[] = [
  { campo: 'mesesConRelacionLaboral', etiqueta: 'Meses con relación laboral en 2025' },
  { campo: 'dependientesAdicionales336', etiqueta: 'Dependientes económicos (máx. 4)' },
  { campo: 'pagosMedicinaPrepagadaConfirmados', etiqueta: 'Medicina prepagada pagada en 2025 ($)' },
  { campo: 'interesesVivienda', etiqueta: 'Intereses de crédito de vivienda ($)' },
  { campo: 'interesesIcetex', etiqueta: 'Intereses ICETEX ($)' },
  { campo: 'gmfTotalPagado', etiqueta: 'GMF (4×1000) total pagado ($)' },
  { campo: 'rendimientosAdicionalesConComponente', etiqueta: 'Otros rendimientos financieros ($)' },
  { campo: 'rendimientosSinComponente', etiqueta: 'Rendimientos de cesantías ($)' },
  { campo: 'ingresosArrendamientos', etiqueta: 'Arriendos recibidos en 2025, con o sin inmobiliaria ($)' },
  { campo: 'costosArrendamientos', etiqueta: 'Costos del arriendo: predial del inmueble arrendado, comisión, administración ($)' },
  { campo: 'retencionArrendamientos', etiqueta: 'Retención en la fuente sobre arriendos ($)' },
  { campo: 'ingresosNoLaborales', etiqueta: 'Otros ingresos no laborales ($)' },
  { campo: 'costosNoLaborales', etiqueta: 'Costos de esos ingresos, con soporte ($)' },
  { campo: 'retencionNoLaborales', etiqueta: 'Retención en la fuente sobre esos ingresos ($)' },
  { campo: 'deudas', etiqueta: 'Deudas al 31 de diciembre ($)' },
  { campo: 'mesesConPension', etiqueta: 'Meses con pensión en 2025 (si aplica)' },
  { campo: 'declaracionesPrevias', etiqueta: 'Declaraciones presentadas antes' },
  { campo: 'impuestoNetoAnioAnterior', etiqueta: 'Impuesto neto del año anterior ($)' },
  { campo: 'anticipoLiquidadoAnioAnterior', etiqueta: 'Anticipo liquidado en tu declaración anterior ($)' },
  { campo: 'donacionesEsal', etiqueta: 'Donaciones con certificado, a fundaciones ($)' },
  { campo: 'patrimonioLiquidoAnterior', etiqueta: 'Patrimonio líquido del año anterior ($)' },
  { campo: 'justificacionesPatrimoniales', etiqueta: 'Herencias, préstamos o valorizaciones del año ($)' },
];

export function PasoRevision() {
  const documentos = useDeclaracion((s) => s.documentos);
  const [error, setError] = useState<string | null>(null);
  const [calculando, setCalculando] = useState(false);

  const calcular = async () => {
    const bloqueo = exogenaDeOtraPersona();
    if (bloqueo) {
      setError(bloqueo);
      return;
    }
    setCalculando(true);
    setError(null);
    const resultado = await liquidar();
    if ('error' in resultado) {
      setError(resultado.error);
    } else {
      useDeclaracion.getState().guardarResultado(resultado);
      useDeclaracion.getState().irAPaso('resultado');
    }
    setCalculando(false);
  };

  return (
    <section aria-label="Revisión">
      <h2 className="text-2xl font-bold">Revisa antes de calcular</h2>
      <p className="mt-1 text-sm text-texto-suave">
        Estos son los datos que usará el motor. Corrige lo que necesites — tú tienes la última palabra.
      </p>
      <p className="mt-3 rounded-xl bg-primario-suave px-3 py-2 text-sm">
        📄 {documentos.length} documento(s) procesado(s) · usa el paso Documentos para cambiarlos
      </p>
      <AvisosDeCompletitud />
      <DatosDeclarante />
      <PresentacionTardia />
      <FormularioRespuestas />
      <DependienteToggle />
      <ListaActivos />
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-alerta-suave px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => void calcular()}
        disabled={calculando}
        className="mt-6 h-13 w-full rounded-2xl bg-primario py-3.5 font-semibold text-white transition hover:bg-primario-oscuro disabled:opacity-40"
      >
        {calculando ? 'Calculando…' : 'Calcular mi declaración'}
      </button>
      <p className="mt-2 text-center text-xs text-texto-suave">
        El cálculo lo hace un motor determinista — la IA no toca los números.
      </p>
    </section>
  );
}

/** Guardas de calidad: exógena de otra persona o cálculo sin certificados de ingresos. */
function AvisosDeCompletitud() {
  const documentos = useDeclaracion((s) => s.documentos);
  const declarante = useDeclaracion((s) => s.declarante);
  const respuestas = useDeclaracion((s) => s.respuestas);
  const exogena = documentos.find((d) => d.tipo === 'exogena');
  const avisos: string[] = [];
  const saldoAnterior = exogena?.tipo === 'exogena' ? saldoAFavorAnterior(exogena.exogena) : 0;
  if (saldoAnterior > 0 && respuestas.anticipoLiquidadoAnioAnterior > 0) {
    avisos.push(`Tu exógena ya aplica automáticamente el saldo a favor del año anterior (${formatearPesos(saldoAnterior)}). El campo "anticipo liquidado" (${formatearPesos(respuestas.anticipoLiquidadoAnioAnterior)}) es SOLO para la casilla de anticipo de tu declaración pasada — si pusiste ahí el mismo saldo a favor, déjalo en $0 o se restará dos veces.`);
  }
  const cedulaExogena = exogena?.tipo === 'exogena' ? (exogena.exogena.identificacionConsultante ?? '') : '';
  const cedulaTitular = declarante.identificacion.replace(/\D/g, '');
  if (cedulaExogena && cedulaTitular && cedulaExogena !== cedulaTitular) {
    avisos.push(`La exógena subida es de la cédula ${cedulaExogena}, no del titular (${cedulaTitular}). El resultado será incorrecto.`);
  }
  // Pensions and banks fall back to the exógena; only an employer's salary needs its 220.
  const tiene220 = documentos.some((d) => d.tipo === 'certificado_220');
  const empleadores = exogena?.tipo === 'exogena' ? documentosEsperados(exogena.exogena).filter((d) => d.tipo === 'certificado_220' && !d.opcional) : [];
  if (empleadores.length > 0 && !tiene220) {
    avisos.push(`La exógena reporta pagos laborales de ${empleadores.map((e) => e.nombre).join(', ')}, pero no has subido su certificado 220: los ingresos y retenciones de trabajo quedarán en $0 y el cálculo estará incompleto.`);
  }
  const revision = revisarCertificados220(
    documentos.flatMap((d) => (d.tipo === 'certificado_220' ? [d.datos] : [])),
    2025,
  );
  if (revision.duplicados.length > 0) {
    avisos.push('Subiste el mismo certificado 220 más de una vez: lo contamos una sola vez.');
  }
  if (revision.deOtroAnio.length > 0) {
    avisos.push('Hay certificados 220 de otro año: no los usamos. Sube el de 2025.');
  }
  if (avisos.length === 0) {
    return null;
  }
  return (
    <div className="mt-3 space-y-2">
      {avisos.map((aviso) => (
        <p key={aviso} role="alert" className="rounded-xl bg-alerta-suave px-3 py-2 text-sm text-error">
          ⚠️ {aviso}
        </p>
      ))}
    </div>
  );
}

function FormularioRespuestas() {
  const respuestas = useDeclaracion((s) => s.respuestas);
  const actualizarRespuestas = useDeclaracion((s) => s.actualizarRespuestas);
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {CAMPOS_EDITABLES.map(({ campo, etiqueta }) => (
        <label key={campo} className="block rounded-2xl border border-borde bg-card p-3">
          <span className="text-xs font-medium text-texto-suave">{etiqueta}</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={Number(respuestas[campo]) || 0}
            onChange={(e) => actualizarRespuestas({ [campo]: Number(e.target.value) || 0 })}
            className="mt-1 w-full bg-transparent font-mono text-base outline-none"
          />
        </label>
      ))}
    </div>
  );
}

function DependienteToggle() {
  const respuestas = useDeclaracion((s) => s.respuestas);
  const actualizarRespuestas = useDeclaracion((s) => s.actualizarRespuestas);
  return (
    <label className="mt-3 flex items-center justify-between rounded-2xl border border-borde bg-card p-4">
      <span className="text-sm font-medium">¿Aplicas la deducción del 10% por dependientes (art. 387)?</span>
      <input
        type="checkbox"
        checked={respuestas.tieneDependiente387}
        onChange={(e) => actualizarRespuestas({ tieneDependiente387: e.target.checked })}
        className="h-5 w-5 accent-[--primario]"
      />
    </label>
  );
}

function ListaActivos() {
  const respuestas = useDeclaracion((s) => s.respuestas);
  const eliminarActivoManual = useDeclaracion((s) => s.eliminarActivoManual);
  const [descripcion, setDescripcion] = useState('');
  const [valor, setValor] = useState('');

  const agregar = () => {
    const numero = Number(valor);
    if (!descripcion.trim() || !Number.isFinite(numero) || numero <= 0) {
      return;
    }
    useDeclaracion.getState().agregarActivoManual(descripcion.trim(), numero);
    setDescripcion('');
    setValor('');
  };

  return (
    <div className="mt-4 rounded-2xl border border-borde bg-card p-4">
      <p className="font-semibold">Tus bienes al 31 de diciembre</p>
      <p className="text-xs text-texto-suave">
        Además de los saldos bancarios de tus certificados: bienes personales, vehículo, inmuebles, CxC…
      </p>
      <ul className="mt-2 space-y-1">
        {respuestas.activosManuales.map((activo, indice) => (
          <li key={`${activo.descripcion}-${indice}`} className="flex items-center justify-between text-sm">
            <span>{activo.descripcion}</span>
            <span className="flex items-center gap-2 font-mono">
              {formatearPesos(activo.valor)}
              <button
                type="button"
                onClick={() => eliminarActivoManual(indice)}
                aria-label={`Eliminar ${activo.descripcion}`}
                className="text-texto-suave hover:text-error"
              >
                ✕
              </button>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Descripción (ej: vehículo)"
          className="h-11 flex-1 rounded-xl border border-borde bg-background px-3 text-sm outline-none focus:border-primario"
        />
        <input
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          type="number"
          inputMode="numeric"
          placeholder="Valor ($)"
          className="h-11 w-full rounded-xl border border-borde bg-background px-3 font-mono text-sm outline-none focus:border-primario sm:w-40"
        />
        <button
          type="button"
          onClick={agregar}
          className="h-11 rounded-xl bg-primario-suave px-4 text-sm font-semibold text-primario"
        >
          Agregar
        </button>
      </div>
    </div>
  );
}

/** Con la exógena de otra persona el resultado sería de otra persona: no se calcula. */
function exogenaDeOtraPersona(): string | null {
  const { documentos, declarante } = useDeclaracion.getState();
  const exogena = documentos.find((d) => d.tipo === 'exogena');
  const deLaExogena = exogena?.tipo === 'exogena' ? (exogena.exogena.identificacionConsultante ?? '') : '';
  const delTitular = declarante.identificacion.replace(/\D/g, '');
  return deLaExogena && delTitular && deLaExogena !== delTitular
    ? `La exógena es de la cédula ${deLaExogena}, no del titular. Sube la exógena del titular para calcular.`
    : null;
}

async function liquidar(): Promise<ResultadoDeclaracion | { error: string }> {
  const estado = useDeclaracion.getState();
  try {
    return await enviarLiquidacion({
      ...insumosDelEstado(estado),
      identificacion: estado.declarante.identificacion,
      seccionalDian: estado.respuestas.seccionalDian,
    });
  } catch {
    return { error: 'Error de conexión al calcular.' };
  }
}

async function enviarLiquidacion(
  insumos: InsumosPerfil & { identificacion?: string; seccionalDian?: string | undefined },
): Promise<ResultadoDeclaracion | { error: string }> {
  const respuesta = await fetch('/api/liquidar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(insumos),
  });
  const cuerpo = (await respuesta.json()) as { resultado?: ResultadoDeclaracion; error?: string };
  if (!respuesta.ok || !cuerpo.resultado) {
    return { error: cuerpo.error ?? 'No se pudo calcular' };
  }
  return cuerpo.resultado;
}
