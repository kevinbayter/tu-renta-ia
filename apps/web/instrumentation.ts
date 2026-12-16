/**
 * Tareas de mantenimiento del servidor: borrar la evidencia vencida (5 años) y
 * los accesos DIAN guardados que nadie usa. Corre al arrancar y cada día.
 */

const UN_DIA_MS = 24 * 60 * 60 * 1000;

export async function register(): Promise<void> {
  if (process.env['NEXT_RUNTIME'] !== 'nodejs' || !process.env['DATABASE_URL']) {
    return;
  }
  const { purgarDatosVencidos } = await import('./server/mantenimiento');
  void purgarDatosVencidos();
  setInterval(() => void purgarDatosVencidos(), UN_DIA_MS).unref();
}
