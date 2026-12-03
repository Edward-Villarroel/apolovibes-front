

const BASE_URL = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : '/api'
// Evento con el que el cliente HTTP avisa que la sesión ya no se pudo renovar.
// Antes solo se borraba localStorage: React seguía creyendo que el usuario
// estaba logueado (el panel admin quedaba en un estado inconsistente).
export const EVENTO_SESION_EXPIRADA = 'apolovibes:sesion-expirada'
const EXCLUDE_RETRY = ['/auth/login', '/auth/refresh', '/auth/logout', '/auth/mfa/verificar', '/auth/mfa/activar', '/auth/mfa/desactivar', '/auth/cambiar-contrasena']
const TIMEOUT_MS = 30000
const TIMEOUT_SUBIDA_MS = 120000
const TIMEOUT_REFRESH_MS = 60000
const MENSAJE_CONEXION = 'No pudimos cargar la información. Revisa tu conexión e inténtalo de nuevo.'

async function fetchConTimeout(url, opciones, ms) {
  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), ms)
  try {
    return await fetch(url, { ...opciones, signal: controlador.signal })
  } catch (error) {
    if (controlador.signal.aborted) {
      throw new Error(`La request a ${url} tardo mas de ${Math.round(ms / 1000)}s y se cancelo.`)
    }
    throw error
  } finally {
    clearTimeout(temporizador)
  }
}

function instantaneaFormData(fd) {
  const partes = []
  for (const [nombre, valor] of fd.entries()) partes.push([nombre, valor])
  return partes
}

function reconstruirFormData(partes) {
  const fd = new FormData()
  for (const [nombre, valor] of partes) fd.append(nombre, valor)
  return fd
}

function errorDeRespuesta(res, path) {
  return res.clone().json()
    .then(body => {
      const e = new Error(body.mensaje || body.error || `Error ${res.status} al llamar ${path}`)
      e.datos = body
      e.status = res.status
      return e
    })
    .catch(() => {
      const e = new Error(`Error ${res.status} al llamar ${path}`)
      e.datos = null
      e.status = res.status
      return e
    })
}

const PUBLIC_PATHS = ['/productos', '/categorias', '/productos/']
const METODOS_ESCRITURA = ['POST', 'PUT', 'PATCH', 'DELETE']
let refreshPromise = null
// Access token SOLO en memoria (nunca en localStorage: cualquier XSS lo
// leeria de ahi). La sesion se re-hidrata con la cookie de refresh al montar.
let accessToken = null

function authHeaders() {
  return accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
}

// Lo llama AuthContext.login() en cada establecimiento de sesión (bootstrap,
// Google y login email/MFA): sin esto, el access token de React state nunca
// llega a la memoria y toda request autenticada sale sin Authorization.
export function guardarToken(token) {
  accessToken = token
}

function esPublica(path, metodo) {
  if (METODOS_ESCRITURA.includes((metodo || 'GET').toUpperCase())) return false
  return PUBLIC_PATHS.some(p => path === p || path.startsWith(`${p}/`))
}

const ESPERA_ROTACION_CONCURRENTE_MS = 300

async function pedirRefresh() {
  const res = await fetchConTimeout(
    `${BASE_URL}/auth/refresh`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    },
    TIMEOUT_REFRESH_MS
  )
  const body = await res.json().catch(() => null)
  return { ok: res.ok, body, status: res.status }
}

export function intentarRefresh() {
  if (refreshPromise) return refreshPromise

  refreshPromise = (async () => {
    try {
      const primero = await pedirRefresh()
      if (primero.ok) return primero

      // Otra pestaña roto el mismo refresh un instante antes: su Set-Cookie ya
      // llego al navegador, asi que un reintento usa la cookie nueva y no hace
      // falta cerrar la sesion.
      if (primero.body?.codigo !== 'rotacion_concurrente') return primero
      await new Promise(resolver =>
        setTimeout(resolver, ESPERA_ROTACION_CONCURRENTE_MS)
      )
      const segundo = await pedirRefresh()
      return segundo.ok ? segundo : primero
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

function conErrorAmigable(promesa) {
  return promesa.catch(error => {
    const esInternaDelNavegador =
      error instanceof TypeError ||
      error instanceof SyntaxError ||
      error instanceof DOMException
    if (esInternaDelNavegador) {
      throw new Error(MENSAJE_CONEXION, { cause: error })
    }
    throw error
  })
}

async function request(path, options = {}, _retry = false) {
  const { headers = {}, timeoutMs, ...rest } = options
  const esSubida = rest.body instanceof FormData
  const limite = timeoutMs ?? (esSubida ? TIMEOUT_SUBIDA_MS : TIMEOUT_MS)
  const partes = esSubida ? instantaneaFormData(rest.body) : null

  const res = await fetchConTimeout(
    `${BASE_URL}${path}`,
    {
      ...rest,
      credentials: rest.credentials || 'include',
      headers: {
        ...(esSubida ? {} : { 'Content-Type': 'application/json' }),
        ...authHeaders(),
        ...headers,
      },
    },
    limite
  )

  if (res.status === 401 && !_retry && !EXCLUDE_RETRY.includes(path)) {
    const { ok, body, status } = await intentarRefresh()

    if (ok && body?.access_token) {
      guardarToken(body.access_token)
      return request(path, opcionesConBodyValido(options, partes), true)
    }

    if (esPublica(path, rest.method)) {
      const retryRes = await fetchConTimeout(
        `${BASE_URL}${path}`,
        {
          ...rest,
          body: partes ? reconstruirFormData(partes) : rest.body,
          credentials: rest.credentials || 'include',
          headers: {
            ...(esSubida ? {} : { 'Content-Type': 'application/json' }),
            ...headers,
          },
        },
        limite
      )
      if (!retryRes.ok) {
        throw await errorDeRespuesta(retryRes, path)
      }
      return retryRes.json()
    }

    // Solo un 401 definitivo del refresh cierra la sesión. Un 429 (rate
    // limit) o un 5xx son transitorios: matar la sesión por eso dejaba al
    // usuario deslogueado ante un blip del servidor.
    if (status !== 401) {
      const e = new Error(
        status === 429
          ? 'Demasiados intentos de renovar la sesión. Espera unos segundos y vuelve a intentar.'
          : 'No pudimos renovar la sesión. Vuelve a intentar en unos segundos.'
      )
      e.status = status
      throw e
    }

    accessToken = null
    window.dispatchEvent(new CustomEvent(EVENTO_SESION_EXPIRADA))
    throw new Error('Sesion expirada. Inicie sesion de nuevo.')
  }

  if (!res.ok) {
    throw await errorDeRespuesta(res, path)
  }
  return res.json()
}


function opcionesConBodyValido(options, partes) {
  if (!partes) return options
  return { ...options, body: reconstruirFormData(partes) }
}

export const api = {
  get: (path, options = {}) => conErrorAmigable(request(path, options)),
  post: (path, body, options = {}) =>
    conErrorAmigable(
      request(path, {
        ...options,
        method: 'POST',
        body: body instanceof FormData ? body : JSON.stringify(body),
      })
    ),
  put: (path, body, options = {}) =>
    conErrorAmigable(request(path, { ...options, method: 'PUT', body: JSON.stringify(body) })),
  patch: (path, body, options = {}) =>
    conErrorAmigable(request(path, { ...options, method: 'PATCH', body: JSON.stringify(body) })),
  del: (path, options = {}) => conErrorAmigable(request(path, { ...options, method: 'DELETE' })),
  logout: async () => {
    try {
      await fetch(`${BASE_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
      })
    } catch { /* best-effort */ }
    accessToken = null
  },
}
 
function postFormData(path, formData) {
  return conErrorAmigable(
    fetchConTimeout(
      `${BASE_URL}${path}`,
      {
        method: 'POST',
        credentials: 'include',
        headers: {...authHeaders()},
        body: formData
      },
      TIMEOUT_SUBIDA_MS
    ).then(async res => {
      if (!res.ok) throw await errorDeRespuesta(res, path)
      return res.json()
    })
  )
}

export const apiCotizador = {
  estimar: (formData) => postFormData('/cotizaciones/estimar', formData),
  validarImagen: (formData) => postFormData('/cotizaciones/validar-imagen', formData),
} 