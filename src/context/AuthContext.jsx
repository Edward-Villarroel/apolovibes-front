import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { api, intentarRefresh, guardarToken, EVENTO_SESION_EXPIRADA } from '../services/api.js'
import { olvidarAvisoMfa } from '../utils/avisoMfa.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(null)
  const [cargando, setCargando] = useState(true)

  const user = auth?.user ?? null

  useEffect(() => {
    const cerrarSesion = () => setAuth(null)
    window.addEventListener(EVENTO_SESION_EXPIRADA, cerrarSesion)
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, cerrarSesion)
  }, [])

  const login = useCallback((sesion) => {
    // Siembra el token en la memoria de api.js: es lo que hacen leer
    // authHeaders() en cada request. Sin esto, /cart y demás salen en 401.
    if (sesion?.token) guardarToken(sesion.token)
    olvidarAvisoMfa(sesion?.user?.id)
    setAuth(sesion)
  }, [])

  function actualizarUsuario(nuevoUser) {
    setAuth(prev => (prev ? { ...prev, user: nuevoUser } : prev))
  }

  async function logout() {
    await api.logout()
    setAuth(null)
  }

  useEffect(() => {
    // Migración: versiones anteriores guardaban el access token en
    // localStorage['apolovibes_auth']. Ahora vive solo en memoria; se limpia
    // el residuo una sola vez por carga de página.
    try { localStorage.removeItem('apolovibes_auth') } catch {}

    const params = new URLSearchParams(window.location.search)
    const esGoogle = params.get('login') === 'google'
    const error = params.get('error')

    if (esGoogle) {
      const url = new URL(window.location.href)
      url.search = ''
      window.history.replaceState({}, '', url)
    }

    if (esGoogle && error) {
      const mensaje =
        error === 'cuenta_inactiva'
          ? 'Tu cuenta está desactivada'
          : 'No se pudo iniciar sesión con Google'
      setCargando(false)
      alert(mensaje)
      return
    }

    if (esGoogle && params.get('mfa')) {
      sessionStorage.setItem('apolovibes_mfa_pendiente', '1')
      window.dispatchEvent(new CustomEvent('apolovibes:google-mfa'))
      setCargando(false)
      return
    }

    // Hidratación de la sesión: sin storage, la única fuente es la cookie de
    // refresh (httpOnly). Si no hay sesión válida, el refresh falla en
    // silencio y la app queda como anónima.
    ;(async () => {
      try {
        const { ok, body } = await intentarRefresh()
        if (ok && body?.access_token) {
          login({ token: body.access_token, user: body.user })
        } else if (esGoogle) {
          alert('No se pudo iniciar sesión con Google')
        }
      } catch {
        if (esGoogle) alert('No se pudo iniciar sesión con Google')
      } finally {
        setCargando(false)
      }
    })()
  }, [login])

  return (
    <AuthContext.Provider value={{ user, token: auth?.token ?? null, isLoggedIn: !!user, isAdmin: user?.rol === 'admin', 
    isEmpleado: user?.rol === 'empleado', cargando, login, logout, actualizarUsuario }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}
