import posthog from 'posthog-js'

/**
 * Métricas de uso (22/12): cuánta gente entra, qué busca y qué usa.
 *
 * Todo pasa por acá. Se mandan a PostHog (plan gratis, servidores en la UE) y se ven en
 * eu.posthog.com. La clave `phc_...` es pública por diseño: va en el navegador, no es un secreto.
 *
 * Privacidad:
 * - Nunca se identifica a nadie (no hay `identify`): cada navegador es un id anónimo.
 * - Sin cookies: el id anónimo vive en el localStorage del navegador.
 * - Sin grabación de sesiones, sin encuestas y sin autocaptura (no se mandan clics
 *   sueltos ni textos de la pantalla): solo los eventos con nombre que manda `registrar`.
 * - Nunca se manda la ubicación (lat/lon) ni el contenido de la lista.
 * - Se respeta "Do Not Track" del navegador.
 * - PostHog sí ve la IP de cada visita (de ahí saca la ciudad). Para descartarla hay que
 *   activar "Discard client IP data" en la configuración del proyecto en PostHog.
 *
 * Si PostHog falla o un bloqueador lo frena, la app sigue igual: `registrar` nunca tira error.
 */
const CLAVE_POSTHOG = 'phc_uEmS3FzSdncCKRCNPu82HChfR9mF77TKtPTThVVEuWt7'

try {
  posthog.init(CLAVE_POSTHOG, {
    api_host: 'https://eu.i.posthog.com',
    ui_host: 'https://eu.posthog.com',
    persistence: 'localStorage',
    person_profiles: 'identified_only',
    autocapture: false,
    capture_pageview: true,
    disable_session_recording: true,
    disable_surveys: true,
    respect_dnt: true,
  })
} catch {
  // sin métricas, pero la app anda
}

export function registrar(evento, propiedades = {}) {
  try {
    posthog.capture(evento, propiedades)
  } catch {
    // las métricas nunca rompen la app
  }
}

/**
 * Lo escrito en el buscador, listo para mandar: minúsculas, sin tildes, recortado a
 * 40 letras. Las tiras de 5 o más dígitos se tapan con # por si alguien pega un
 * teléfono o un documento (un código de barras también queda tapado).
 */
export function textoBuscado(q) {
  return (q || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\d{5,}/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40)
}
