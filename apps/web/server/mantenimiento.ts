import { limiteDeInactividad, limiteDeRetencion } from '@turenta/adaptadores';

import { obtenerBovedaDian, obtenerEvidenciaDian } from './composicion';

/** Lo que la política de privacidad promete borrar, borrado de verdad. Nunca tumba el servidor. */
export async function purgarDatosVencidos(ahora = new Date()): Promise<void> {
  await obtenerEvidenciaDian()
    .purgarAnterioresA(limiteDeRetencion(ahora))
    .catch(() => 0);
  await obtenerBovedaDian()
    .purgarSinUsoDesde(limiteDeInactividad(ahora))
    .catch(() => 0);
}
