import {
  crearConexionDianDesdeEnv,
  crearEmailDesdeEnv,
  crearLlmDesdeEnv,
  BovedaCredencialesPrisma,
  crearPasarelaDesdeEnv,
  EvidenciaAutorizacionPrisma,
  ExtractorCertificados,
  LimitadorDian,
  PagosPrisma,
  RepositorioPrisma,
} from '@turenta/adaptadores';

import type {
  BovedaCredencialesPort,
  ConexionDianPort,
  EmailPort,
  EvidenciaAutorizacionPort,
  LlmPort,
  PagosPort,
  PasarelaPagosPort,
  RepositorioPort,
} from '@turenta/core';

/**
 * Composición hexagonal del lado servidor: único lugar de apps/web
 * que instancia adaptadores e inyecta puertos.
 */

let llmSingleton: LlmPort | undefined;
let extractorSingleton: ExtractorCertificados | undefined;
let repositorioSingleton: RepositorioPort | undefined;
let emailSingleton: EmailPort | undefined;

export function obtenerLlm(): LlmPort {
  llmSingleton ??= crearLlmDesdeEnv(process.env);
  return llmSingleton;
}

export function obtenerExtractor(): ExtractorCertificados {
  extractorSingleton ??= new ExtractorCertificados(obtenerLlm());
  return extractorSingleton;
}

export function obtenerRepositorio(): RepositorioPort {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL no configurada');
  }
  repositorioSingleton ??= RepositorioPrisma.desdeUrl(url);
  return repositorioSingleton;
}

export function obtenerEmail(): EmailPort {
  emailSingleton ??= crearEmailDesdeEnv(process.env);
  return emailSingleton;
}

let conexionDian: ConexionDianPort | undefined;
let evidenciaDian: EvidenciaAutorizacionPort | undefined;
let limitadorDian: LimitadorDian | undefined;

/**
 * Conexión con el MUISCA a través del worker aislado. Si no está configurado,
 * la fábrica devuelve una conexión que informa 'servicio_no_disponible' y la
 * vía manual sigue disponible (PLAN-DIAN §1.4).
 */
export function obtenerConexionDian(): ConexionDianPort {
  conexionDian ??= crearConexionDianDesdeEnv(process.env);
  return conexionDian;
}

export function obtenerEvidenciaDian(): EvidenciaAutorizacionPort {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL no configurada');
  }
  evidenciaDian ??= EvidenciaAutorizacionPrisma.desdeUrl(url);
  return evidenciaDian;
}

let bovedaDian: BovedaCredencialesPort | undefined;

/** Guarda solo sobres cifrados: la clave para abrirlos vive en el worker. */
export function obtenerBovedaDian(): BovedaCredencialesPort {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL no configurada');
  }
  bovedaDian ??= BovedaCredencialesPrisma.desdeUrl(url);
  return bovedaDian;
}

export function obtenerLimitadorDian(): LimitadorDian {
  limitadorDian ??= new LimitadorDian();
  return limitadorDian;
}

let pagos: PagosPort | undefined;
let pasarela: PasarelaPagosPort | null | undefined;

export function obtenerPagos(): PagosPort {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL no configurada');
  }
  pagos ??= PagosPrisma.desdeUrl(url);
  return pagos;
}

/** null si Wompi no está configurado: entonces no se cobra. */
export function obtenerPasarela(): PasarelaPagosPort | null {
  if (pasarela === undefined) {
    pasarela = crearPasarelaDesdeEnv(process.env);
  }
  return pasarela;
}
