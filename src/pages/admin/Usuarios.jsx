import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, ChevronLeft, ChevronRight, Eye, EyeOff, FileText, KeyRound, Mail, Plus, RefreshCw, Search, ShoppingBag, Trash2, User, Users } from 'lucide-react'
import { usuariosApi } from '../../services/usuarios.js'
import ConfirmModal from '../../components/ConfirmModal.jsx'
import SelectOpciones from '../../components/SelectOpciones.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { mediaPath } from '../../utils/media.js'
import { adminCache } from '../../utils/adminCache.js'

function numero(valor) {
  return Number(valor || 0).toLocaleString('es-CL')
}

const ROLES_ALTA = [
  { value: 'empleado', label: 'Empleado' },
  { value: 'admin', label: 'Administrador' },
]

const OPCIONES_ROL_FILTRO = [
  { value: 'todos', label: 'Todos los usuarios' },
  { value: 'cliente', label: 'Cliente' },
  { value: 'empleado', label: 'Empleado' },
  { value: 'admin', label: 'Administrador' },
]

const OPCIONES_CUENTA_FILTRO = [
  { value: 'todos', label: 'Todas las cuentas' },
  { value: 'empresa', label: 'Cuenta de empresa' },
  { value: 'personal', label: 'Cuenta personal' },
]

const overlayModal = {
  position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.49)',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  zIndex: 9999, backdropFilter: 'blur(4px)', padding: 20,
}

const modalCardStyle = {
  background: 'var(--surface)', borderRadius: 20,
  width: '100%', maxWidth: 520, maxHeight: '90vh',
  boxShadow: '0 20px 60px rgba(0,0,0,.3)', position: 'relative',
  display: 'flex', flexDirection: 'column', overflow: 'hidden',
}

const inputModalStyle = {
  width: '100%', padding: '11px 14px', borderRadius: 10,
  border: '1px solid var(--line)', background: 'var(--bg)',
  color: 'var(--input-text)', fontSize: 14, outline: 'none',
  boxSizing: 'border-box',
}

const labelModalStyle = {
  fontSize: 12, color: 'var(--text-dim)', display: 'block', marginBottom: 6,
}

const analizarPassword = (pw) => {
  const reqs = [
    { id: 'largo', label: 'Mínimo 8 caracteres', ok: pw.length >= 8 },
    { id: 'variedad', label: 'Mayúsculas y minúsculas', ok: /[a-z]/.test(pw) && /[A-Z]/.test(pw) },
    { id: 'numero', label: 'Al menos un número', ok: /\d/.test(pw) },
    { id: 'simbolo', label: 'Al menos un símbolo', ok: /[^A-Za-z0-9]/.test(pw) },
  ]
  const puntos = reqs.filter(r => r.ok).length
  if (!pw) return { reqs, puntos, nivel: null, color: null }
  const nivel = puntos <= 1 ? 'Insegura' : puntos === 2 ? 'Débil' : puntos === 3 ? 'Media' : 'Segura'
  const color = puntos <= 1 ? '#ef4444' : puntos === 2 ? '#f59e0b' : puntos === 3 ? '#eab308' : '#22c55e'
  return { reqs, puntos, nivel, color }
}

function validarAltaUsuario(form) {
  const errores = {}
  const nombre = form.nombre.trim()
  const apellido = form.apellido.trim()
  const email = form.email.trim()
  const password = form.password

  if (!nombre) errores.nombre = 'El nombre es obligatorio'
  else if (nombre.length > 60) errores.nombre = 'El nombre es demasiado largo'

  if (!apellido) errores.apellido = 'El apellido es obligatorio'
  else if (apellido.length > 60) errores.apellido = 'El apellido es demasiado largo'

  if (!email) errores.email = 'El correo electrónico es obligatorio'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errores.email = 'Ingresa un correo electrónico válido'

  if (!password) errores.password = 'La contraseña es obligatoria'
  else {
    const f = analizarPassword(password)
    if (!f.reqs.every(r => r.ok)) errores.password = 'La contraseña no cumple los requisitos de seguridad'
  }

  if (!['empleado', 'admin'].includes(form.rol)) errores.rol = 'Selecciona un rol válido'

  return errores
}

// ---------- tarjeta de resumen ----------

function TarjetaResumen({ icon: Icon, label, valor, detalle, children }) {
  return (
    <div style={{
      background: 'var(--surface-3)', border: '1px solid var(--line)', borderRadius: 12,
      padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{
          width: 36, height: 36, borderRadius: '50%', background: 'rgba(250,127,25,.14)',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <Icon size={18} style={{ color: 'var(--accent)' }} aria-hidden="true" />
        </span>
        <span style={{ fontSize: 13, color: 'var(--text-on-bg)', opacity: 0.8 }}>{label}</span>
      </div>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 36, fontWeight: 600, lineHeight: 1, color: 'var(--text-on-bg)' }}>
        {valor}
      </div>
      {detalle && (
        <div style={{ fontSize: 13, color: 'var(--text-on-bg)', opacity: 0.8 }}>{detalle}</div>
      )}
      {children}
    </div>
  )
}

// ---------- barra de cotizaciones ----------

function BarraCotizaciones({ total, aprobadas, rechazadas }) {
  if (!total) return null
  const pendientes = Math.max(0, total - aprobadas - rechazadas)
  const pct = (n) => `${(n / total) * 100}%`
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div
        role="img"
        aria-label={`${aprobadas} aprobadas, ${rechazadas} rechazadas, ${pendientes} pendientes`}
        style={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden', gap: 2 }}
      >
        <span style={{ width: pct(aprobadas), background: 'var(--green, #22c55e)' }} />
        <span style={{ width: pct(rechazadas), background: 'var(--red, #ef4444)' }} />
        <span style={{ width: pct(pendientes), background: 'var(--line)' }} />
      </div>
      <div style={{ fontSize: 13, color: 'var(--text-on-bg)', opacity: 0.8 }}>
        {numero(aprobadas)} aprobadas · {numero(rechazadas)} rechazadas · {numero(pendientes)} pendientes
      </div>
    </div>
  )
}

// ---------- celda numerica ----------

function CeldaNumero({ valor, color, titulo }) {
  return (
    <td
      title={titulo}
      style={{ padding: '13px 10px', fontFamily: 'var(--font-mono)', color: color || 'var(--text-on-bg)', whiteSpace: 'nowrap', textAlign: 'center' }}
    >
      {numero(valor)}
    </td>
  )
}

// ---------- badge de estado ----------

function BadgeEstado({ activo }) {
  const estiloActiva = {
    color: 'var(--green, #22c55e)',
    background: 'rgba(34, 197, 94, .16)',
  }
  const estiloBloqueada = {
    color: 'var(--red, #ef4444)',
    background: 'rgba(239, 68, 68, .16)',
  }
  const estilo = activo ? estiloActiva : estiloBloqueada
  const texto = activo ? 'Activa' : 'Bloqueada'
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.4px',
      padding: '2px 8px', borderRadius: 20,
      color: estilo.color, background: estilo.background,
    }}>
      <span style={{
        width: 6, height: 6, borderRadius: '50%',
        background: estilo.color,
        display: 'inline-block',
      }} />
      {texto}
    </span>
  )
}

// ---------- modal alta usuario ----------

function ModalAltaUsuario({ abierto, onCerrar, onGuardar, guardando, error }) {
  const [form, setForm] = useState({ nombre: '', apellido: '', email: '', password: '', rol: 'empleado' })
  const [errores, setErrores] = useState({})
  const [tocado, setTocado] = useState({})
  const [mostrarPassword, setMostrarPassword] = useState(false)

  useLayoutEffect(() => {
    if (!abierto) return undefined
    const scrollY = window.scrollY
    document.body.style.position = 'fixed'
    document.body.style.top = `-${scrollY}px`
    document.body.style.width = '100%'
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.position = ''
      document.body.style.top = ''
      document.body.style.width = ''
      document.body.style.overflow = ''
      window.scrollTo(0, scrollY)
    }
  }, [abierto])

  useEffect(() => {
    if (abierto) {
      setForm({ nombre: '', apellido: '', email: '', password: '', rol: 'empleado' })
      setErrores({})
      setTocado({})
      setMostrarPassword(false)
    }
  }, [abierto])

  if (!abierto) return null

  const fortaleza = analizarPassword(form.password)

  const cambiar = (campo, valor) => {
    setForm(f => ({ ...f, [campo]: valor }))
    if (tocado[campo]) {
      const siguientes = validarAltaUsuario({ ...form, [campo]: valor })
      setErrores(prev => ({ ...prev, [campo]: siguientes[campo] }))
    }
  }

  const marcarTocado = (campo) => {
    setTocado(prev => ({ ...prev, [campo]: true }))
    const siguientes = validarAltaUsuario(form)
    setErrores(prev => ({ ...prev, [campo]: siguientes[campo] }))
  }

  const enviar = (e) => {
    e.preventDefault()
    const siguientes = validarAltaUsuario(form)
    setErrores(siguientes)
    setTocado({ nombre: true, apellido: true, email: true, password: true, rol: true })
    if (Object.keys(siguientes).length > 0) return
    onGuardar({
      nombre: form.nombre.trim(),
      apellido: form.apellido.trim(),
      email: form.email.trim(),
      password: form.password,
      rol: form.rol,
    })
  }

  const errorCampo = (campo) => tocado[campo] && errores[campo]

  return createPortal(
    <div style={overlayModal} onClick={onCerrar}>
      <div style={modalCardStyle} onClick={e => e.stopPropagation()}>
        <button
          onClick={onCerrar}
          aria-label="Cerrar"
          style={{
            position: 'absolute', top: 16, right: 18, background: 'none',
            border: 'none', color: 'var(--text-dim)', fontSize: 20, cursor: 'pointer', zIndex: 4, lineHeight: 1,
          }}
        >
          &times;
        </button>

        <style>{`
          .modal-scroll::-webkit-scrollbar { width: 6px; }
          .modal-scroll::-webkit-scrollbar-track { background: transparent; margin: 8px 0; }
          .modal-scroll::-webkit-scrollbar-thumb { background: var(--line); border-radius: 3px; }
          .modal-scroll::-webkit-scrollbar-thumb:hover { background: var(--text-dim); }
          .modal-scroll { scrollbar-gutter: stable; }
        `}</style>

        <div style={{
          flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10,
          padding: '15px 52px 13px', background: 'var(--surface)', borderBottom: '1px solid var(--line)',
        }}>
          <img src={mediaPath('apolo-vibes-logo.webp')} alt="Logo" loading="lazy" decoding="async" width="447" height="512" style={{ height: 60, width: 'auto', marginBottom: -10 }} />
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--text)', fontFamily: 'var(--font-display)' }}>
            Crear usuario
          </h2>
        </div>

        <div className="modal-scroll" style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
          <form id="form-alta-usuario" onSubmit={enviar} noValidate style={{ padding: '22px 36px 32px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, marginBottom: 16 }}>
              <div>
                <label style={labelModalStyle} htmlFor="alta-nombre">Nombre *</label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)', display: 'flex', pointerEvents: 'none' }}>
                    <User size={16} />
                  </span>
                  <input
                    id="alta-nombre"
                    value={form.nombre}
                    onChange={e => cambiar('nombre', e.target.value)}
                    onBlur={() => marcarTocado('nombre')}
                    placeholder="Nombre"
                    style={{ ...inputModalStyle, paddingLeft: 34, borderColor: errorCampo('nombre') ? '#ef4444' : 'var(--line)' }}
                  />
                </div>
                {errorCampo('nombre') && <p style={{ color: '#ef4444', fontSize: 12, margin: '6px 0 0' }}>{errores.nombre}</p>}
              </div>

              <div>
                <label style={labelModalStyle} htmlFor="alta-apellido">Apellido *</label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)', display: 'flex', pointerEvents: 'none' }}>
                    <User size={16} />
                  </span>
                  <input
                    id="alta-apellido"
                    value={form.apellido}
                    onChange={e => cambiar('apellido', e.target.value)}
                    onBlur={() => marcarTocado('apellido')}
                    placeholder="Apellido"
                    style={{ ...inputModalStyle, paddingLeft: 34, borderColor: errorCampo('apellido') ? '#ef4444' : 'var(--line)' }}
                  />
                </div>
                {errorCampo('apellido') && <p style={{ color: '#ef4444', fontSize: 12, margin: '6px 0 0' }}>{errores.apellido}</p>}
              </div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={labelModalStyle} htmlFor="alta-email">Correo electrónico *</label>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)', display: 'flex', pointerEvents: 'none' }}>
                  <Mail size={16} />
                </span>
                <input
                  id="alta-email"
                  type="email"
                  value={form.email}
                  onChange={e => cambiar('email', e.target.value)}
                  onBlur={() => marcarTocado('email')}
                  placeholder="Correo electrónico"
                  style={{ ...inputModalStyle, paddingLeft: 34, borderColor: errorCampo('email') ? '#ef4444' : 'var(--line)' }}
                />
              </div>
              {errorCampo('email') && <p style={{ color: '#ef4444', fontSize: 12, margin: '6px 0 0' }}>{errores.email}</p>}
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={labelModalStyle} htmlFor="alta-password">Contraseña *</label>
              <div style={{ position: 'relative', marginBottom: 6 }}>
                <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)', display: 'flex', pointerEvents: 'none', zIndex: 1 }}>
                  <KeyRound size={16} />
                </span>
                <input
                  id="alta-password"
                  type={mostrarPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={e => cambiar('password', e.target.value)}
                  onBlur={() => marcarTocado('password')}
                  placeholder="Contraseña segura"
                  style={{ ...inputModalStyle, paddingLeft: 34, paddingRight: 34, borderColor: errorCampo('password') ? '#ef4444' : 'var(--line)' }}
                />
                <button
                  type="button"
                  onClick={() => setMostrarPassword(v => !v)}
                  aria-label={`${mostrarPassword ? 'Ocultar' : 'Mostrar'} contraseña`}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', zIndex: 1, background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: 4, display: 'flex' }}
                >
                  {mostrarPassword ? <Eye size={16} /> : <EyeOff size={16} />}
                </button>
              </div>

              <div style={{ marginTop: 2, background: 'var(--surface-2)', borderRadius: 10, padding: '10px 12px' }}>
                <div style={{ display: 'grid', gap: 3 }}>
                  {fortaleza.reqs.map(r => (
                    <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: r.ok ? '#22c55e' : 'var(--text-dim)', transition: 'color .15s' }}>
                      <span style={{ fontSize: 12 }}>{r.ok ? '✓' : '○'}</span>
                      {r.label}
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
                  {[1, 2, 3, 4].map(i => (
                    <span
                      key={i}
                      style={{
                        flex: 1, height: 4, borderRadius: 2, transition: 'background .15s',
                        background: fortaleza.nivel && i <= fortaleza.puntos ? fortaleza.color : 'var(--line)',
                      }}
                    />
                  ))}
                </div>
                <p style={{ fontSize: 11, fontWeight: 600, color: fortaleza.color || 'var(--text-dim)', margin: '4px 0 0', minHeight: 14 }}>
                  {fortaleza.nivel || 'La fortaleza se actualiza mientras escribes'}
                </p>
              </div>
              {errorCampo('password') && <p style={{ color: '#ef4444', fontSize: 12, margin: '6px 0 0' }}>{errores.password}</p>}
            </div>

            <div style={{ marginBottom: 0 }}>
              <label style={labelModalStyle} id="alta-rol-label">Rol inicial *</label>
              <SelectOpciones
                options={ROLES_ALTA}
                value={form.rol}
                onChange={(v) => cambiar('rol', v)}
                placeholder="Seleccionar rol..."
              />
              {errorCampo('rol') && <p style={{ color: '#ef4444', fontSize: 12, margin: '6px 0 0' }}>{errores.rol}</p>}
            </div>
          </form>
        </div>

        <div style={{ flexShrink: 0, padding: '14px 36px', background: 'var(--surface)', borderTop: '1px solid var(--line)' }}>
          {error && <p style={{ color: '#ef4444', fontSize: 12, margin: '0 0 10px' }}>{error}</p>}
          <div style={{ display: 'flex', gap: 12 }}>
            <button
              type="button"
              onClick={onCerrar}
              style={{
                flex: 1, padding: '12px 0', borderRadius: 10, border: '1px solid var(--line)',
                background: 'transparent', color: 'var(--text-dim)', fontSize: 14, fontWeight: 500, cursor: 'pointer',
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-alta-usuario"
              disabled={guardando}
              style={{
                flex: 2, padding: '12px 0', borderRadius: 10, border: 'none',
                background: 'var(--accent)', color: 'var(--text)', fontSize: 14, fontWeight: 600,
                cursor: guardando ? 'default' : 'pointer', opacity: guardando ? .7 : 1,
              }}
            >
              {guardando ? 'Creando...' : 'Crear usuario'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}

// ---------- componente principal ----------

export default function Usuarios() {
  const cacheUsuarios = adminCache.get('usuarios')
  const [usuarios, setUsuarios] = useState(cacheUsuarios || [])
  const [cargando, setCargando] = useState(!cacheUsuarios)
  const [error, setError] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [filtroRol, setFiltroRol] = useState('todos')
  const [filtroCuenta, setFiltroCuenta] = useState('empresa')
  const [pagina, setPagina] = useState(1)
  const [recarga, setRecarga] = useState(0)
  const [filasPorPagina, setFilasPorPagina] = useState(6)
  const [modalAbierto, setModalAbierto] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [errorAlta, setErrorAlta] = useState(null)
  const [usuarioEliminar, setUsuarioEliminar] = useState(null)
  const [eliminando, setEliminando] = useState(false)

  const { user: usuarioActual } = useAuth()
  const esAdminActual = usuarioActual?.rol === 'admin'

  useEffect(() => {
    let vigente = true
    if (!adminCache.has('usuarios')) setCargando(true)
    setError(null)
    usuariosApi.listar()
      .then(res => {
        if (!vigente) return
        const lista = res.usuarios ?? []
        adminCache.set('usuarios', lista)
        setUsuarios(lista)
      })
      .catch(err => {
        if (!vigente) return
        if (!adminCache.has('usuarios')) setError(err.message)
      })
      .finally(() => {
        if (vigente) setCargando(false)
      })
    return () => { vigente = false }
  }, [recarga])

  useEffect(() => {
    const calcularFilas = () => {

      const disponible = window.innerHeight - 450
      const base = Math.floor(disponible / 56)
      const maximo = window.innerWidth < 768 ? 6 : 10
      setFilasPorPagina(Math.max(3, Math.min(base, maximo)))
    }
    calcularFilas()
    window.addEventListener('resize', calcularFilas)
    return () => window.removeEventListener('resize', calcularFilas)
  }, [])

  const filtrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase()
    const esEmpresa = (u) => String(u.email || '').toLowerCase().endsWith('@apolovibes.cl')
    return usuarios.filter(u => {
      const nombre = `${u.nombre_completo || ''} ${u.nombre || ''} ${u.apellido || ''}`
      const coincideBusqueda = !termino
        || nombre.toLowerCase().includes(termino)
        || (u.email || '').toLowerCase().includes(termino)
      const coincideRol = filtroRol === 'todos' || u.rol === filtroRol
      const coincideCuenta =
        filtroCuenta === 'todos'
        || (filtroCuenta === 'empresa' && esEmpresa(u))
        || (filtroCuenta === 'personal' && !esEmpresa(u))
      return coincideBusqueda && coincideRol && coincideCuenta
    })
  }, [usuarios, busqueda, filtroRol, filtroCuenta])

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / filasPorPagina))

  useEffect(() => {
    if (pagina > totalPaginas) setPagina(totalPaginas)
  }, [totalPaginas, pagina])

  const usuariosPagina = useMemo(() => {
    const inicio = (pagina - 1) * filasPorPagina
    return filtrados.slice(inicio, inicio + filasPorPagina)
  }, [filtrados, pagina, filasPorPagina])

  const resumen = useMemo(() => usuarios.reduce((acc, u) => ({
    productos: acc.productos + Number(u.productos_comprados || 0),
    pedidas: acc.pedidas + Number(u.cotizaciones_pedidas || 0),
    aprobadas: acc.aprobadas + Number(u.cotizaciones_aprobadas || 0),
    rechazadas: acc.rechazadas + Number(u.cotizaciones_rechazadas || 0),
    activos: acc.activos + (u.activo ? 1 : 0),
  }), { productos: 0, pedidas: 0, aprobadas: 0, rechazadas: 0, activos: 0 }), [usuarios])

  function refrescar() {
    setRecarga(n => n + 1)
  }

  async function guardarUsuario(form) {
    setGuardando(true)
    setErrorAlta(null)
    try {
      await usuariosApi.crear(form)
      setModalAbierto(false)
      refrescar()
    } catch (err) {
      setErrorAlta(err.message)
    } finally {
      setGuardando(false)
    }
  }

  async function confirmarEliminar() {
    if (!usuarioEliminar) return
    setEliminando(true)
    try {
      await usuariosApi.eliminar(usuarioEliminar.id)
      setUsuarioEliminar(null)
      refrescar()
    } catch (err) {
      setErrorAlta(err.message)
    } finally {
      setEliminando(false)
    }
  }

  async function toggleEstado(u) {
    try {
      await usuariosApi.cambiarEstado(u.id, !u.activo)
      refrescar()
    } catch (err) {
      setErrorAlta(err.message)
    }
  }

  async function cambiarRol(u, rol) {
    try {
      await usuariosApi.cambiarRol(u.id, rol)
      refrescar()
    } catch (err) {
      setErrorAlta(err.message)
    }
  }

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, margin: 0, color: 'var(--text-on-bg)' }}>Usuarios</h1>
          </div>
          <button
            type="button"
            onClick={() => { setErrorAlta(null); setModalAbierto(true) }}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, padding: '0 20px',
              borderRadius: 10, border: 'none', background: 'var(--surface)', color: '#fff',
              fontSize: 14, fontWeight: 600, cursor: 'pointer',
            }}
          >
            <Plus size={16} aria-hidden="true" />
            Agregar usuario
          </button>
        </div>

        <div style={{
          display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
          background: 'var(--line)', border: '1px solid var(--line)', borderRadius: 12, padding: 12,
        }}>
          <div style={{ position: 'relative', flex: '1 1 320px' }}>
            <Search
              size={16}
              aria-hidden="true"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-on-bg)', pointerEvents: 'none', zIndex: 1 }}
            />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => { setBusqueda(e.target.value); setPagina(1) }}
              placeholder="Buscar por nombre o correo..."
              aria-label="Buscar usuarios"
              style={{
                width: '100%', minHeight: 44, padding: '0 12px 0 38px', borderRadius: 10,
                border: '1px solid var(--line)', background: 'var(--input-bg)',
                color: 'var(--text-on-bg)', fontSize: 14, boxSizing: 'border-box',
              }}
            />
          </div>
          <div style={{ flex: '0 1 220px', minWidth: 180 }}>
            <SelectOpciones
              options={OPCIONES_ROL_FILTRO}
              value={filtroRol}
              onChange={(v) => { setFiltroRol(v); setPagina(1) }}
              placeholder="Todos los usuarios"
            />
          </div>
          <div style={{ flex: '0 1 280px', minWidth: 200 }}>
            <SelectOpciones
              options={OPCIONES_CUENTA_FILTRO}
              value={filtroCuenta}
              onChange={(v) => { setFiltroCuenta(v); setPagina(1) }}
              placeholder="Todas las cuentas"
            />
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginBottom: 24 }}>
        <TarjetaResumen
          icon={Users}
          label="Usuarios registrados"
          valor={cargando && usuarios.length === 0 ? '—' : numero(usuarios.length)}
          detalle={cargando && usuarios.length === 0 ? undefined : `${numero(resumen.activos)} activos · ${numero(usuarios.length - resumen.activos)} bloqueados`}
        >
          {cargando && usuarios.length === 0 && <span className="db-skel" style={{ display: 'block', height: 10, borderRadius: 6, width: '70%', marginTop: 8 }} />}
        </TarjetaResumen>
        <TarjetaResumen
          icon={ShoppingBag}
          label="Productos comprados"
          valor={cargando && usuarios.length === 0 ? '—' : numero(resumen.productos)}
          detalle={cargando && usuarios.length === 0 ? undefined : 'Unidades en pedidos pagados'}
        >
          {cargando && usuarios.length === 0 && <span className="db-skel" style={{ display: 'block', height: 10, borderRadius: 6, width: '60%', marginTop: 8 }} />}
        </TarjetaResumen>
        <TarjetaResumen
          icon={FileText}
          label="Cotizaciones pedidas"
          valor={cargando && usuarios.length === 0 ? '—' : numero(resumen.pedidas)}
        >
          {!cargando || usuarios.length > 0 ? (
            <BarraCotizaciones total={resumen.pedidas} aprobadas={resumen.aprobadas} rechazadas={resumen.rechazadas} />
          ) : (
            <span className="db-skel" style={{ display: 'block', height: 10, borderRadius: 6, width: '80%', marginTop: 8 }} />
          )}
        </TarjetaResumen>
      </div>

      {error ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--red, #ef4444)', fontSize: 13, flexWrap: 'wrap' }}>
          <AlertTriangle size={16} />
          No se pudo cargar el listado de usuarios: {error}
          <button
            type="button"
            onClick={() => setRecarga(n => n + 1)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px',
              borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surface-3)',
              color: 'var(--text-on-bg)', fontSize: 12.5, cursor: 'pointer',
            }}
          >
            <RefreshCw size={13} />
            Reintentar
          </button>
        </div>
      ) : cargando && usuarios.length === 0 ? (
        <div className="admin-table-wrap">
          <table className="admin-table admin-table--usuarios">
            <thead>
              <tr style={{ color: 'var(--text-on-bg)', textAlign: 'left', fontSize: 11, textTransform: 'uppercase' }}>
                <th style={{ padding: '0 10px 12px' }}>Nombre</th>
                <th style={{ padding: '0 10px 12px' }}>Correo</th>
                <th style={{ padding: '0 10px 12px', textAlign: 'center' }}>Productos comprados</th>
                <th style={{ padding: '0 10px 12px', textAlign: 'center' }}>Cotizaciones pedidas</th>
                <th style={{ padding: '0 10px 12px', textAlign: 'center' }}>Aprobadas</th>
                <th style={{ padding: '0 10px 12px', textAlign: 'center' }}>Rechazadas</th>
                <th style={{ padding: '0 10px 12px' }}>Estado</th>
                <th style={{ padding: '0 10px 12px', textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 6 }).map((_, i) => (
                <tr key={`sk-${i}`} style={{ borderTop: '1px solid var(--surface-3)' }}>
                  {Array.from({ length: 8 }).map((__, j) => (
                    <td key={j} style={{ padding: '13px 10px' }}>
                      <span className="db-skel" style={{ display: 'block', height: 12, borderRadius: 6, width: j === 7 ? 24 : `${45 + (j * 8) % 35}%` }} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : usuarios.length === 0 ? (
        <p style={{ color: 'var(--text-on-bg)' }}>Todavía no hay usuarios registrados.</p>
      ) : filtrados.length === 0 ? (
        <p style={{ color: 'var(--text-on-bg)' }}>
          {!busqueda && filtroRol === 'todos' && filtroCuenta === 'todos'
            ? 'No hay usuarios registrados.'
            : `No hay usuarios que coincidan con${busqueda ? ` "${busqueda}"` : ''}${filtroRol !== 'todos' ? ` y rol "${filtroRol}"` : ''}${filtroCuenta !== 'todos' ? ` y cuenta "${filtroCuenta === 'empresa' ? 'empresa' : 'personal'}"` : ''}`}
        </p>
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table admin-table--usuarios">
              <thead>
                <tr style={{ color: 'var(--text-on-bg)', textAlign: 'left', fontSize: 11, textTransform: 'uppercase' }}>
                  <th style={{ padding: '0 10px 12px' }}>Nombre</th>
                  <th style={{ padding: '0 10px 12px' }}>Correo</th>
                  <th style={{ padding: '0 10px 12px', textAlign: 'center' }}>Productos comprados</th>
                  <th style={{ padding: '0 10px 12px', textAlign: 'center' }}>Cotizaciones pedidas</th>
                  <th style={{ padding: '0 10px 12px', textAlign: 'center' }}>Aprobadas</th>
                  <th style={{ padding: '0 10px 12px', textAlign: 'center' }}>Rechazadas</th>
                  <th style={{ padding: '0 10px 12px' }}>Estado</th>
                  <th style={{ padding: '0 10px 12px', textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuariosPagina.map(u => {
                  const esPropia = esAdminActual && String(u.id) === String(usuarioActual?.id)
                  const esEmpresa = String(u.email || '').toLowerCase().endsWith('@apolovibes.cl')
                  return (
                    <tr key={u.id} style={{ borderTop: '1px solid var(--surface-3)' }}>
                      <td style={{ padding: '13px 10px', color: 'var(--text-on-bg)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span>{u.nombre_completo || '—'}</span>
                        </div>
                      </td>
                      <td style={{ padding: '13px 10px', color: 'var(--text-on-bg)' }}>{u.email}</td>
                      <CeldaNumero
                        valor={u.productos_comprados}
                        titulo={`${numero(u.pedidos_pagados)} ${Number(u.pedidos_pagados) === 1 ? 'pedido pagado' : 'pedidos pagados'}`}
                      />
                      <CeldaNumero valor={u.cotizaciones_pedidas} />
                      <CeldaNumero valor={u.cotizaciones_aprobadas} color="var(--green, #22c55e)" />
                      <CeldaNumero valor={u.cotizaciones_rechazadas} color="var(--red, #ef4444)" />
                      <td style={{ padding: '13px 10px' }}>
                        <BadgeEstado activo={u.activo} />
                      </td>
                      <td style={{ padding: '13px 10px', textAlign: 'right' }}>
                        {esPropia ? (
                          <span style={{ fontSize: 11.5, color: 'var(--text-on-bg)' }}>Tu cuenta</span>
                        ) : (
                          <div style={{ display: 'inline-flex', gap: 6, justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              onClick={() => toggleEstado(u)}
                              title={u.activo ? 'Bloquear cuenta' : 'Desbloquear cuenta'}
                              style={{
                                padding: '6px 10px', borderRadius: 8, border: '1px solid var(--line)',
                                background: 'var(--input-bg)', color: 'var(--text-on-bg)', fontSize: 11.5, cursor: 'pointer',
                              }}
                            >
                              {u.activo ? 'Bloquear' : 'Desbloquear'}
                            </button>
                            {u.rol === 'admin' ? (
                              <button
                                type="button"
                                onClick={() => cambiarRol(u, 'cliente')}
                                title="Quitar permisos de administrador"
                                style={{
                                  padding: '6px 10px', borderRadius: 8, border: '1px solid var(--line)',
                                  background: 'var(--input-bg)', color: 'var(--text-on-bg)', fontSize: 11.5, cursor: 'pointer',
                                }}
                              >
                                Quitar admin
                              </button>
                            ) : u.rol === 'empleado' ? (
                              <button
                                type="button"
                                onClick={() => cambiarRol(u, 'cliente')}
                                title="Quitar rol de empleado"
                                style={{
                                  padding: '6px 10px', borderRadius: 8, border: '1px solid var(--line)',
                                  background: 'var(--input-bg)', color: 'var(--text-on-bg)', fontSize: 11.5, cursor: 'pointer',
                                }}
                              >
                                Quitar empleado
                              </button>
                            ) : esEmpresa ? (
                              <button
                                type="button"
                                onClick={() => cambiarRol(u, 'empleado')}
                                title="Otorgar rol de empleado"
                                style={{
                                  padding: '6px 10px', borderRadius: 8, border: '1px solid var(--line)',
                                  background: 'var(--input-bg)', color: 'var(--text-on-bg)', fontSize: 11.5, cursor: 'pointer',
                                }}
                              >
                                Dar empleado
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => { setErrorAlta(null); setUsuarioEliminar(u) }}
                              title="Eliminar usuario"
                              aria-label="Eliminar usuario"
                              style={{
                                padding: '6px 10px', borderRadius: 8, border: '1px solid var(--line)',
                                background: 'var(--input-bg)', color: 'var(--red, #ef4444)', fontSize: 11.5, cursor: 'pointer',
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {filtrados.length > 0 && (
            <div
              style={{
                position: 'sticky', bottom: 0, zIndex: 10,
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                marginTop: 'auto', gap: 8, padding: '20px 16px 12px',
                background: 'var(--bg)', borderTop: '1px solid var(--surface-3)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-on-bg)' }}>
                <button
                  onClick={() => setPagina(p => Math.max(1, p - 1))}
                  disabled={pagina === 1}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: 30, height: 30, borderRadius: 8, border: '1px solid var(--surface-3)',
                    background: 'transparent', color: 'var(--text-on-bg)',
                    cursor: pagina === 1 ? 'not-allowed' : 'pointer',
                    opacity: pagina === 1 ? 0.4 : 1,
                  }}
                  aria-label="Página anterior"
                >
                  <ChevronLeft size={15} />
                </button>

                <span style={{ padding: '0 8px', fontFamily: 'var(--font-mono)' }}>
                  {pagina} / {totalPaginas}
                </span>

                <button
                  onClick={() => setPagina(p => Math.min(totalPaginas, p + 1))}
                  disabled={pagina === totalPaginas}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: 30, height: 30, borderRadius: 8, border: '1px solid var(--surface-3)',
                    background: 'transparent', color: 'var(--text-on-bg)',
                    cursor: pagina === totalPaginas ? 'not-allowed' : 'pointer',
                    opacity: pagina === totalPaginas ? 0.4 : 1,
                  }}
                  aria-label="Página siguiente"
                >
                  <ChevronRight size={15} />
                </button>
              </div>

              <span style={{ fontSize: 11, color: 'var(--text-on-bg)' }}>
                Mostrando {(pagina - 1) * filasPorPagina + 1}
                –{Math.min(pagina * filasPorPagina, filtrados.length)} de {filtrados.length}
              </span>
            </div>
          )}
        </>
      )}

      {errorAlta && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,.49)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, backdropFilter: 'blur(4px)',
        }} onClick={() => setErrorAlta(null)}>
          <div style={{
            background: 'var(--surface)', borderRadius: 16, padding: '32px 28px',
            width: '100%', maxWidth: 420, boxShadow: '0 20px 60px rgba(0,0,0,.3)', textAlign: 'center',
          }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginBottom: 10 }}>
              <AlertTriangle size={32} style={{ color: 'var(--red, #ef4444)' }} />
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>Error</h3>
            <p style={{ margin: '0 0 22px', fontSize: 13, color: 'var(--text)' }}>{errorAlta}</p>
            <button
              type="button"
              onClick={() => setErrorAlta(null)}
              style={{
                width: '100%', padding: '10px 0', borderRadius: 10, border: '1px solid var(--line)',
                background: 'transparent', color: 'var(--text)', fontSize: 13, fontWeight: 500, cursor: 'pointer',
              }}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {usuarioEliminar && (
        <ConfirmModal
          titulo="Eliminar usuario"
          mensaje={`¿Seguro que querés eliminar a «${usuarioEliminar.nombre_completo || usuarioEliminar.email}»? Esta acción no se puede deshacer.`}
          textoCancelar="Cancelar"
          textoConfirmar="Eliminar usuario"
          textoCargando="Eliminando…"
          onConfirm={confirmarEliminar}
          onCancel={() => setUsuarioEliminar(null)}
        />
      )}

      <ModalAltaUsuario
        abierto={modalAbierto}
        onCerrar={() => { setModalAbierto(false); setErrorAlta(null) }}
        onGuardar={guardarUsuario}
        guardando={guardando}
        error={errorAlta}
      />
    </>
  )
}
