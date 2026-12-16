'use client';

import { mesesTrabajadosSegunCertificados, precargarDesdeExogena } from '@turenta/core';
import { create } from 'zustand';

import { useDeclaracion } from '@/lib/store';

import type { DocumentoProcesado } from '@/lib/tipos';

/**
 * Pipeline compartido de subida de documentos (paso Exógena y paso Documentos):
 * mismo endpoint, misma clasificación por IA, misma precarga determinista.
 */

export const ANIO_GRAVABLE = 2025;

export const NOMBRES_TIPO: Record<DocumentoProcesado['tipo'], string> = {
  exogena: 'Exógena DIAN',
  certificado_220: 'Certificado 220',
  certificado_bancario: 'Certificado bancario',
  medicina_prepagada: 'Medicina prepagada',
  declaracion_anterior: 'Declaración del año anterior',
  otro: 'Otro documento',
};

interface EstadoSubidas {
  /** Lecturas que bloquean el avance: sin ellas el paso siguiente no tiene sentido. */
  enCurso: number;
  /** Lecturas en segundo plano: el usuario sigue mientras tanto. */
  enSegundoPlano: number;
  /** Fallo de una lectura en segundo plano; sobrevive a navegar entre pasos. */
  avisoSegundoPlano: string | null;
  iniciar: () => void;
  terminar: () => void;
  iniciarEnSegundoPlano: () => void;
  terminarEnSegundoPlano: () => void;
  fallarEnSegundoPlano: (aviso: string) => void;
}

/** Estado efímero (NO persistido) de las lecturas de documentos. */
export const useSubidas = create<EstadoSubidas>((set) => ({
  enCurso: 0,
  enSegundoPlano: 0,
  avisoSegundoPlano: null,
  iniciar: () => set((s) => ({ enCurso: s.enCurso + 1 })),
  terminar: () => set((s) => ({ enCurso: Math.max(0, s.enCurso - 1) })),
  iniciarEnSegundoPlano: () =>
    set((s) => ({ enSegundoPlano: s.enSegundoPlano + 1, avisoSegundoPlano: null })),
  terminarEnSegundoPlano: () => set((s) => ({ enSegundoPlano: Math.max(0, s.enSegundoPlano - 1) })),
  fallarEnSegundoPlano: (aviso) => set({ avisoSegundoPlano: aviso }),
}));

/** 401 en pleno wizard = sesión expirada: al login con retorno, recargando para soltar el estado. */
export function irAIngresar(): { error: string } {
  window.location.assign(new URL('/ingresar?siguiente=/declaracion', window.location.origin));
  return { error: 'Tu sesión expiró. Ingresa de nuevo para continuar.' };
}

export async function subirArchivo(
  archivo: File,
  tipoConocido?: string,
  enSegundoPlano = false,
): Promise<DocumentoProcesado | { error: string }> {
  const estado = useSubidas.getState();
  const marcarInicio = enSegundoPlano ? estado.iniciarEnSegundoPlano : estado.iniciar;
  const marcarFin = enSegundoPlano ? estado.terminarEnSegundoPlano : estado.terminar;
  marcarInicio();
  try {
    return await enviarArchivo(archivo, tipoConocido);
  } catch {
    return { error: 'Error de conexión. Intenta de nuevo.' };
  } finally {
    marcarFin();
  }
}

function precargarExogena(doc: Extract<DocumentoProcesado, { tipo: 'exogena' }>): void {
  const titular = useDeclaracion.getState().declarante.identificacion.replace(/\D/g, '');
  const consultante = doc.exogena.identificacionConsultante;
  if (doc.exogena.anioGravable !== ANIO_GRAVABLE || (titular && consultante && titular !== consultante)) {
    return;
  }
  const precarga = precargarDesdeExogena(doc.exogena);
  useDeclaracion.getState().actualizarRespuestas(precarga.respuestas);
}

/** Lo reportado en los documentos no se pregunta: se precarga y la entrevista solo lo confirma. */
export function aplicarPrecarga(doc: DocumentoProcesado): void {
  if (doc.tipo === 'exogena') {
    precargarExogena(doc);
    return;
  }
  if (doc.tipo === 'declaracion_anterior' && doc.datos.anioGravable === ANIO_GRAVABLE - 1) {
    precargarDesdeDeclaracionAnterior(doc.datos);
    return;
  }
  precargarMesesDesde220(doc);
}

/**
 * La declaración del año pasado responde sola lo que el usuario no recuerda:
 * patrimonio líquido (casilla 31), impuesto neto (126) y anticipo (133).
 */
function precargarDesdeDeclaracionAnterior(datos: {
  patrimonioLiquido: number;
  impuestoNetoRenta: number;
  anticipoAnioSiguiente: number;
}): void {
  const estado = useDeclaracion.getState();
  estado.actualizarRespuestas({
    patrimonioLiquidoAnterior: datos.patrimonioLiquido,
    impuestoNetoAnioAnterior: datos.impuestoNetoRenta,
    anticipoLiquidadoAnioAnterior: datos.anticipoAnioSiguiente,
    declaracionesPrevias: Math.max(1, estado.respuestas.declaracionesPrevias),
  });
}

/** Los meses trabajados salen del "período de la certificación" de los 220 (unión entre empleadores). */
function precargarMesesDesde220(doc: DocumentoProcesado): void {
  if (doc.tipo !== 'certificado_220') {
    return;
  }
  const certificados = useDeclaracion
    .getState()
    .documentos.filter((d): d is Extract<DocumentoProcesado, { tipo: 'certificado_220' }> => d.tipo === 'certificado_220');
  const meses = mesesTrabajadosSegunCertificados(certificados.map((d) => d.datos), ANIO_GRAVABLE);
  if (meses !== null) {
    useDeclaracion.getState().actualizarRespuestas({ mesesConRelacionLaboral: meses });
  }
}

/**
 * Registra un documento en el flujo: lo sube, lo guarda en el estado y aplica
 * la precarga. Es el trío que antes estaba duplicado en cada pantalla.
 */
export async function registrarDocumento(
  archivo: File,
  tipoConocido?: string,
  enSegundoPlano = false,
): Promise<DocumentoProcesado | { error: string }> {
  const resultado = await subirArchivo(archivo, tipoConocido, enSegundoPlano);
  if ('error' in resultado && enSegundoPlano) {
    useSubidas.getState().fallarEnSegundoPlano(resultado.error);
    return resultado;
  }
  if ('error' in resultado) {
    return resultado;
  }
  if (resultado.tipo === 'exogena') {
    archivosExogena.set(resultado.id, archivo);
  }
  useDeclaracion.getState().agregarDocumento(resultado);
  aplicarPrecarga(resultado);
  return resultado;
}

/** El store persiste solo el parseo: el .xlsx original vive aquí mientras dure la pestaña. */
const archivosExogena = new Map<string, File>();

export function archivoExogenaDe(id: string): File | null {
  return archivosExogena.get(id) ?? null;
}

/**
 * Lo que llega de la DIAN entra por el MISMO camino que un archivo subido a
 * mano: se convierte en File y se reutiliza el pipeline completo. Así no hay
 * una segunda ruta de parseo que mantener sincronizada.
 */
export function registrarDocumentoDian(
  nombreArchivo: string,
  contenidoBase64: string,
  tipoConocido?: string,
  enSegundoPlano = false,
): Promise<DocumentoProcesado | { error: string }> {
  const binario = Uint8Array.from(atob(contenidoBase64), (c) => c.charCodeAt(0));
  return registrarDocumento(new File([binario], nombreArchivo), tipoConocido, enSegundoPlano);
}

/** Cada cuánto se pregunta por el resultado y cuánto se espera como máximo. */
const MS_ENTRE_CONSULTAS = 2_000;
const INTENTOS_MAXIMOS = 150;

async function enviarArchivo(
  archivo: File,
  tipoConocido?: string,
): Promise<DocumentoProcesado | { error: string }> {
  const formData = new FormData();
  formData.append('archivo', archivo);
  if (tipoConocido) {
    formData.append('tipoConocido', tipoConocido);
  }
  const respuesta = await fetch('/api/documentos', { method: 'POST', body: formData });
  if (respuesta.status === 401) {
    return irAIngresar();
  }
  const cuerpo = (await respuesta.json()) as Record<string, unknown>;
  if (!respuesta.ok) {
    return { error: String(cuerpo.error ?? 'No se pudo procesar') };
  }
  return esperarResultado(String(cuerpo.tareaId ?? ''), archivo.name);
}

/**
 * La lectura corre en el servidor y aquí se pregunta por ella: mantener la
 * petición abierta chocaba con el límite del proxy y el usuario veía un error
 * de conexión cuando el documento ya se había leído bien.
 */
async function esperarResultado(
  tareaId: string,
  nombreArchivo: string,
  intento = 0,
): Promise<DocumentoProcesado | { error: string }> {
  if (intento >= INTENTOS_MAXIMOS) {
    return { error: 'La lectura está tardando demasiado. Intenta de nuevo.' };
  }
  const paso = await esperarYConsultar(tareaId, nombreArchivo);
  return paso ?? esperarResultado(tareaId, nombreArchivo, intento + 1);
}

function esperarYConsultar(
  tareaId: string,
  nombreArchivo: string,
): Promise<DocumentoProcesado | { error: string } | null> {
  return new Promise((listo) => setTimeout(listo, MS_ENTRE_CONSULTAS)).then(() =>
    consultarTarea(tareaId, nombreArchivo),
  );
}

/** null mientras siga en curso. */
async function consultarTarea(
  tareaId: string,
  nombreArchivo: string,
): Promise<DocumentoProcesado | { error: string } | null> {
  const respuesta = await fetch(`/api/documentos?tarea=${encodeURIComponent(tareaId)}`);
  if (respuesta.status === 401) {
    return irAIngresar();
  }
  const cuerpo = (await respuesta.json()) as Record<string, unknown>;
  if (!respuesta.ok) {
    return { error: String(cuerpo.error ?? 'No se pudo procesar') };
  }
  if (cuerpo.estado === 'en_curso') {
    return null;
  }
  return { id: crypto.randomUUID(), nombreArchivo, ...cuerpo } as DocumentoProcesado;
}
