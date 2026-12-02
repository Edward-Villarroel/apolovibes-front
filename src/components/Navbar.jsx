import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { useState, useEffect, useRef } from 'react'
import { useCart } from '../context/CartContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useTheme } from '../context/ThemeContext.jsx'
import { mediaPath, urlMedia } from '../utils/media.js'
import {
  ShoppingCart, Menu, X, User, LayoutDashboard, LogOut, Moon, Sun, CircleCheck, ClipboardList,
  Minus, Plus, Trash2, ShieldCheck, Calculator, ChevronRight, ReceiptText, Store
} from 'lucide-react'
import { useProductos } from '../context/ProductContext.jsx'
import LoginModal from './LoginModal.jsx'
import SeguridadModal from './SeguridadModal.jsx'
import ConfirmModal from './ConfirmModal.jsx'

const TITULOS_CATEGORIA = {
  'disenos a medida': 'Diseños a medida',
}

const tituloCategoria = (nombre) => {
  const clave = String(nombre || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
  return TITULOS_CATEGORIA[clave] || nombre
}

/* ───────── Checkout: una sola definición para todo el archivo ───────── */
const estaEnCheckout = () => Boolean(
  window.__checkoutBlocking && (
    (window.__checkoutLocation && window.__checkoutLocation.endsWith('/checkout')) ||
    window.location.pathname.includes('/checkout')
  )
)

const pedirConfirmacionCheckout = (to) => {
  window.dispatchEvent(new CustomEvent('checkout:request-confirm', { detail: { to } }))
}

/* Botón del menú desplegable de escritorio.
   data-checkout-ok hace que el interceptor global lo deje pasar:
   cada botón maneja el checkout por su cuenta (irA / modales). */
function ItemMenu({ icon: Icono, onClick, children }) {
  return (
    <button
      data-checkout-ok
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 10, width: '100%',
        padding: '12px 16px', border: 'none', background: 'none',
        color: 'var(--text)', fontSize: 13, cursor: 'pointer',
        textAlign: 'left', transition: 'background .15s',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--accent-soft)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
    >
      <Icono size={16} color="var(--text)" />
      {children}
    </button>
  )
}

export default function Navbar() {
  const { items, cantidadTotal, solicitarLogin, abrirLogin, cerrarLogin, quitarItem, actualizarCantidadItem, total, requiereLogin, cargando: cargandoCarrito } = useCart()
  const { isLoggedIn, isAdmin, isEmpleado, logout, user, cargando: authCargando } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [seguridadOpen, setSeguridadOpen] = useState(false)
  const [confirmarLogout, setConfirmarLogout] = useState(false)
  const userMenuRef = useRef(null)
  const cartMenuRef = useRef(null)
  const prevIsLoggedIn = useRef(isLoggedIn)
  const navigate = useNavigate()
  const { categorias } = useProductos()
  const esEmpleado = isEmpleado
  const esCliente = !isAdmin && !isEmpleado
  const RUTA_VENTA_LOCAL = '/admin/venta'

  useEffect(() => {
    const alScrollear = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', alScrollear)
    return () => window.removeEventListener('scroll', alScrollear)
  }, [])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileOpen])

  useEffect(() => {
    if (!userMenuOpen) return
    function handleClick(e) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [userMenuOpen])

  useEffect(() => {
    if (!cartOpen) return
    function handleClick(e) {
      if (cartMenuRef.current && !cartMenuRef.current.contains(e.target)) {
        setCartOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [cartOpen])

  useEffect(() => {
    const abrirGoogleMfa = () => abrirLogin()
    window.addEventListener('apolovibes:google-mfa', abrirGoogleMfa)
    return () => window.removeEventListener('apolovibes:google-mfa', abrirGoogleMfa)
  }, [abrirLogin])

  useEffect(() => {
    if (isLoggedIn && solicitarLogin && !cargandoCarrito) cerrarLogin()
  }, [isLoggedIn, solicitarLogin, cargandoCarrito, cerrarLogin])

  useEffect(() => {
    const acaboDeIniciarSesion = !prevIsLoggedIn.current && isLoggedIn
    prevIsLoggedIn.current = isLoggedIn
    if (acaboDeIniciarSesion && mobileOpen) {
      setMobileOpen(false)
    }
  }, [isLoggedIn, mobileOpen])

  /* Interceptor global: dentro del checkout bloquea los links y los botones
     del header que navegan, y pide confirmación antes de salir. */
  useEffect(() => {
    function interceptarNavegacion(e) {
      const target = e.target
      if (!(target instanceof Element)) return
      if (!estaEnCheckout()) return

      // Links internos
      const enlace = target.closest('a')
      if (enlace) {
        const href = enlace.getAttribute('href')
        if (
          href &&
          !href.startsWith('http') &&
          !href.startsWith('mailto:') &&
          !href.startsWith('tel:') &&
          !href.startsWith('#') &&
          !href.startsWith('javascript:') &&
          enlace.target !== '_blank'
        ) {
          e.preventDefault()
          e.stopPropagation()
          e.stopImmediatePropagation()
          pedirConfirmacionCheckout(href)
          return
        }
      }

      // Botones del header que navegan
      if (target.closest('header')) {
        const boton = target.closest('button')
        if (boton) {
          if (boton.getAttribute('aria-label') === 'Carrito') return
          if (boton.getAttribute('aria-label') === 'Mi cuenta') return
          if (boton.classList.contains('theme-toggle')) return
          if (boton.classList.contains('hamburger')) return
          if (boton.closest('.cart-icon')) return
          if (boton.dataset.checkoutOk !== undefined) return
          e.preventDefault()
          e.stopPropagation()
          e.stopImmediatePropagation()
          pedirConfirmacionCheckout('/')
        }
      }
    }

    document.addEventListener('click', interceptarNavegacion, true)
    return () => document.removeEventListener('click', interceptarNavegacion, true)
  }, [])

  /* Navega, o pide confirmación si el checkout está activo.
     `cerrar` (opcional) cierra el menú que esté abierto. */
  function irA(path, cerrar) {
    cerrar?.()
    if (estaEnCheckout()) {
      pedirConfirmacionCheckout(path)
      return
    }
    navigate(path)
  }

  const handleMobileNav = (path) => irA(path, () => setMobileOpen(false))

  function handlePedirLogout(cerrarMenu) {
    cerrarMenu()
    setConfirmarLogout(true)
  }

  async function handleLogout() {
    try {
      await logout()
    } finally {
      setConfirmarLogout(false)
      navigate('/')
    }
  }

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        background: scrolled ? 'rgba(250,127,25,.55)' : 'rgba(250,127,25,1)',
        backdropFilter: scrolled ? 'blur(10px)' : 'none',
        borderBottom: '1px solid rgba(30,58,95,.15)',
        transition: 'background .3s ease, backdrop-filter .3s ease'
      }}
    >
      <div
        className="wrap"
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          padding: '18px 32px',
          maxWidth: '100%',
          color: '#FBF7EE'
        }}
      >
        {/* LOGO */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            className="hamburger"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menú"
          >
            <Menu size={24} />
          </button>

          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 18, color: '#FBF7EE' }}>
            <img src={mediaPath('nombrelogo2.webp')} alt="Logo" loading="lazy" decoding="async" width="512" height="171" style={{ height: 50, width: 'auto' }} />
          </Link>
        </div>

        {/* Desktop nav (el interceptor ya protege estos links en el checkout) */}
        <nav className="nav-links hide-mobile">
          <Link to="/categorias">Catálogo</Link>
          {esCliente && <Link to="/cotizar">Cotiza tu producto</Link>}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, justifyContent: 'flex-end' }}>
          <button
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
            title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
            style={{
              width: 34, height: 34, borderRadius: '50%',
              border: '1.5px solid rgba(251,247,238,.3)',
              background: 'rgba(251,247,238,.1)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', color: '#FBF7EE',
              transition: 'border-color .2s, background .2s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(251,247,238,.6)'; e.currentTarget.style.background = 'rgba(251,247,238,.15)' }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(251,247,238,.3)'; e.currentTarget.style.background = 'rgba(251,247,238,.1)' }}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* Desktop auth */}
          <div style={{ position: 'relative' }} ref={userMenuRef}>
            <button
              onClick={() => {
                if (authCargando) return
                isLoggedIn ? setUserMenuOpen(v => !v) : abrirLogin()
              }}
              aria-label="Mi cuenta"
              style={{
                width: 34, height: 34, borderRadius: '50%',
                border: '1.5px solid rgba(251,247,238,.3)',
                background: 'rgba(251,247,238,.1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: authCargando ? 'default' : 'pointer', color: '#FBF7EE',
                transition: 'border-color .2s, background .35s',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'rgba(251,247,238,.6)'; e.currentTarget.style.background = 'rgba(251,247,238,.15)' }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(251,247,238,.3)'; e.currentTarget.style.background = 'rgba(251,247,238,.1)' }}
            >
              <User size={18} />
            </button>

            {/* Dropdown */}
            {userMenuOpen && isLoggedIn && (
              <div style={{
                position: 'absolute', top: 'calc(100% + 8px)', right: 0,
                background: 'rgba(250,127,25,1)',
                border: '1px solid var(--line)',
                borderRadius: 12,
                minWidth: 200,
                boxShadow: '0 12px 40px rgba(0, 0, 0, 0.55)',
                overflow: 'hidden',
                zIndex: 200,
              }}>
                <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--bg)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
                      {user?.nombre || user?.email}
                    </span>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      color: '#02ff5f', fontSize: 11, fontWeight: 700, letterSpacing: .3,
                    }}>
                      Activo<CircleCheck size={13} />
                    </span>
                  </div>
                </div>

                {esEmpleado && (
                  <ItemMenu icon={Store} onClick={() => irA(RUTA_VENTA_LOCAL, () => setUserMenuOpen(false))}>
                    Registrar venta
                  </ItemMenu>
                )}
                {isAdmin && (
                  <ItemMenu icon={LayoutDashboard} onClick={() => irA('/admin', () => setUserMenuOpen(false))}>
                    Panel Administrador
                  </ItemMenu>
                )}
                {esCliente && (
                  <ItemMenu icon={ClipboardList} onClick={() => irA('/mis-pedidos', () => setUserMenuOpen(false))}>
                    Mis pedidos
                  </ItemMenu>
                )}
                {esCliente && (
                  <ItemMenu icon={ReceiptText} onClick={() => irA('/mis-cotizaciones', () => setUserMenuOpen(false))}>
                    Mis cotizaciones
                  </ItemMenu>
                )}
                <ItemMenu icon={ShieldCheck} onClick={() => { setUserMenuOpen(false); setSeguridadOpen(true) }}>
                  Seguridad
                </ItemMenu>

                <button
                  data-checkout-ok
                  onClick={() => handlePedirLogout(() => setUserMenuOpen(false))}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    width: 'calc(100% - 16px)', margin: '8px',
                    padding: '11px 12px', border: 'none', borderRadius: 8,
                    background: 'var(--red)',
                    color: '#fff', fontSize: 13, fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'filter .15s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.filter = 'brightness(.85)')}
                  onMouseLeave={(e) => (e.currentTarget.style.filter = 'none')}
                >
                  <LogOut size={16} />
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>

          {/* El carrito es solo para clientes */}
          {esCliente && (
            <div className="cart-icon" ref={cartMenuRef} style={{ position: 'relative', color: '#FBF7EE' }}>
              <button
                onClick={() => setCartOpen(v => !v)}
                aria-label="Carrito"
                aria-expanded={cartOpen}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  cursor: 'pointer',
                  color: '#FBF7EE',
                }}
              >
                <ShoppingCart size={24} />
                {cantidadTotal > 0 && (
                  <span className="cart-badge">{cantidadTotal}</span>
                )}
              </button>

              {cartOpen && (
                <div style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  right: 0,
                  background: 'var(--bg)',
                  border: '1px solid var(--line)',
                  borderRadius: 12,
                  width: 380,
                  maxWidth: '92vw',
                  boxShadow: '0 12px 40px rgba(0, 0, 0, 0.25)',
                  overflow: 'hidden',
                  zIndex: 200,
                  animation: 'toast-entrada 0.3s ease',
                }}>
                  {/* Encabezado: título + aviso dentro del mismo bloque (sin margen negativo) */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', padding: '14px 16px 10px', borderBottom: '1px solid var(--bg)' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: 'var(--text-on-bg)' }}> Tu carrito</h1>
                        <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>
                          ({cantidadTotal} {cantidadTotal === 1 ? 'producto' : 'productos'})
                        </span>
                      </div>
                      {!requiereLogin && items.length > 0 && (
                        <p style={{ fontSize: 11, color: 'var(--text-dim)', margin: '2px 0 0' }}>
                          (Los Productos en tu carrito no están reservados).
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => setCartOpen(false)}
                      aria-label="Cerrar carrito"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-dim)', padding: 2 }}
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="separador-suave" style={{ display: 'flex', flexDirection: 'column', fontSize: 16, color: 'var(--text)' }}></div>

                  {/* 294px = el primer ítem (sin padding superior) + 2 ítems: muestra 3 completos */}
                  <div style={{ maxHeight: 294, overflowY: 'auto', scrollSnapType: 'y mandatory' }}>
                    {requiereLogin ? (
                      <div style={{ padding: '32px 16px', textAlign: 'center' }}>
                        <img
                          src={mediaPath('carritoVacio.webp')}
                          alt="Carrito"
                          loading="lazy"
                          decoding="async"
                          width="512"
                          height="512"
                          style={{ display: 'block', height: 100, width: 'auto', margin: '0 auto 0' }}
                        />
                        <p style={{ fontSize: 13, color: 'var(--text-dim)', margin: '0 0 14px' }}>
                          Inicia sesión para usar el carrito.
                        </p>
                        <button
                          className="btn btn-primary"
                          onClick={() => { setCartOpen(false); abrirLogin() }}
                          style={{ color: 'var(--text)' }}
                        >
                          Iniciar sesión
                        </button>
                      </div>
                    ) : items.length === 0 ? (
                      <div style={{ padding: '32px 16px', textAlign: 'center' }}>
                        <img
                          src={mediaPath('carritoVacio.webp')}
                          alt="Carrito vacío"
                          loading="lazy"
                          decoding="async"
                          width="512"
                          height="512"
                          style={{ display: 'block', height: 100, width: 'auto', margin: '0 auto 0' }}
                        />
                        <p style={{ fontSize: 13, color: 'var(--text-dim)', margin: '0 0 14px' }}>
                          Tu carrito está vacío.
                        </p>
                        <button
                          className="btn btn-primary"
                          onClick={() => irA('/categorias', () => setCartOpen(false))}
                          style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--text)', background: 'var(--surface)' }}
                        >
                          Ver catálogo
                        </button>
                      </div>
                    ) : (
                      items.map((item, index) => (
                        <div
                          key={item.itemId}
                          style={{
                            display: 'flex',
                            gap: 12,
                            padding: '12px 16px',
                            paddingTop: index === 0 ? 0 : 12,
                            scrollSnapAlign: 'start',
                            borderBottom: index < items.length - 1 ? '1px solid var(--surface-3)' : 'none',
                          }}
                        >
                          <Link
                            to={`/producto/${item.id}`}
                            onClick={() => setCartOpen(false)}
                            style={{
                              width: 56,
                              height: 56,
                              borderRadius: 8,
                              overflow: 'hidden',
                              background: item.imagen ? 'var(--input-bg)' : 'var(--surface-2)',
                              flexShrink: 0,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {item.imagen && (
                              <img
                                src={urlMedia(item.imagen)}
                                alt={item.nombre}
                                loading="eager"
                                decoding="async"
                                width="56"
                                height="56"
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            )}
                          </Link>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                              <p style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-on-bg)', margin: '0 0 4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {item.nombre}
                              </p>
                              <button
                                type="button"
                                onClick={() => quitarItem(item.itemId)}
                                aria-label={`Quitar ${item.nombre} del carrito`}
                                title="Quitar producto"
                                style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: 2, flexShrink: 0 }}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                            <p style={{ fontSize: 12, color: 'var(--text-on-bg)', margin: '0 0 8px' }}>
                              ${item.precio.toLocaleString('es-CL')} c/u
                            </p>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                              <div style={{ display: 'flex', background: 'var(--bg)', alignItems: 'center', border: '1px solid var(--line)', borderRadius: 6, overflow: 'hidden' }}>
                                <button
                                  type="button"
                                  onClick={() => actualizarCantidadItem(item.itemId, Math.max(1, item.cantidad - 1))}
                                  aria-label={`Reducir cantidad de ${item.nombre}`}
                                  style={{
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    width: 26, height: 26, border: 'none', background: 'var(--surface-3)',
                                    color: 'var(--text-on-bg)', cursor: 'pointer',
                                  }}
                                >
                                  <Minus size={13} style={{ color: 'var(--text-on-bg)' }} />
                                </button>
                                <span style={{ minWidth: 26, textAlign: 'center', fontSize: 13, color: 'var(--text-on-bg)' }}>
                                  {item.cantidad}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => actualizarCantidadItem(item.itemId, item.cantidad + 1)}
                                  aria-label={`Aumentar cantidad de ${item.nombre}`}
                                  style={{
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    width: 26, height: 26, border: 'none', background: 'var(--surface-3)',
                                    color: 'var(--text-on-bg)', cursor: 'pointer',
                                  }}
                                >
                                  <Plus size={13} style={{ color: 'var(--text-on-bg)' }} />
                                </button>
                              </div>
                              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 800, color: 'var(--text-on-bg)' }}>
                                ${(item.precio * item.cantidad).toLocaleString('es-CL')}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="separador-suave" style={{ display: 'flex', flexDirection: 'column', fontSize: 16, color: 'var(--text-on-bg)' }}></div>

                  {!requiereLogin && items.length > 0 && (
                    <div style={{ padding: '14px 16px', borderTop: '1px solid var(--bg)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 600, color: 'var(--text-on-bg)', marginBottom: 12 }}>
                        <span>Total</span>
                        <span style={{ fontFamily: 'var(--font-mono)' }}>${total.toLocaleString('es-CL')} CLP</span>
                      </div>
                      <button
                        className="btn btn-primary"
                        onClick={() => irA('/carrito', () => setCartOpen(false))}
                        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--text)', background: 'var(--surface)' }}
                      >
                        Continuar con la compra
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile menu overlay (portal fuera del header: el interceptor no lo afecta) */}
      {createPortal(
        <div
          className={`nav-mobile-overlay ${mobileOpen ? 'open' : ''}`}
          onClick={() => setMobileOpen(false)}
        >
          <div className="nav-mobile-menu" onClick={e => e.stopPropagation()}>
            {/* Bloque superior: usuario o login + X a la derecha */}
            <div className="nm-header">
              <div className="nm-header-top">
                <div className="nm-user">
                  <User size={22} />
                  <span>{isLoggedIn ? (user?.nombre || user?.email) : '¡Te damos la bienvenida!'}</span>
                </div>
                <button className="nm-close" onClick={() => setMobileOpen(false)} aria-label="Cerrar menú">
                  <X size={24} />
                </button>
              </div>
              {!isLoggedIn && (
                <button className="nm-login" onClick={() => { setMobileOpen(false); abrirLogin() }}>
                  Inicia sesión
                </button>
              )}
            </div>

            {/* Menú de usuario: pedidos, cotizaciones o panel admin */}
            {isLoggedIn && (
              esEmpleado ? (
                <div className="nm-section">
                  <button className="nm-item" onClick={() => handleMobileNav(RUTA_VENTA_LOCAL)}>
                    <Store size={18} />
                    Registrar venta
                  </button>
                </div>
              ) : isAdmin ? (
                <div className="nm-section">
                  <button className="nm-item" onClick={() => handleMobileNav('/admin')}>
                    <LayoutDashboard size={18} />
                    Panel admin
                  </button>
                </div>
              ) : (
                <>
                  <div className="nm-section">
                    <button className="nm-item" onClick={() => handleMobileNav('/mis-pedidos')}>
                      <ClipboardList size={18} />
                      Mis pedidos
                    </button>
                  </div>
                  <div className="nm-section">
                    <button className="nm-item" onClick={() => handleMobileNav('/mis-cotizaciones')}>
                      <ReceiptText size={18} />
                      Mis cotizaciones
                    </button>
                  </div>
                </>
              )
            )}

            {esCliente && (
              <div className="nm-section">
                <button className="nm-item" onClick={() => handleMobileNav('/cotizar')}>
                  <Calculator size={18} /> Cotiza tu producto
                </button>
              </div>
            )}

            {/* Categorías */}
            <div className="nm-section">
              <div className="nm-title">Categorías</div>
              <button className="nm-item" onClick={() => handleMobileNav('/categorias')}>
                Ver todo el catálogo <ChevronRight size={18} className="nm-chevron" />
              </button>
              {categorias.map(c => (
                <button
                  key={c.id}
                  className="nm-item"
                  onClick={() => handleMobileNav(`/categorias?cat=${c.id}`)}
                >
                  {tituloCategoria(c.nombre)} <ChevronRight size={18} className="nm-chevron" />
                </button>
              ))}
            </div>

            {/* Resto */}
            {isLoggedIn && (
              <div className="nm-section">
                <button className="nm-item" onClick={() => { setMobileOpen(false); setSeguridadOpen(true) }}>
                  <ShieldCheck size={18} /> Seguridad
                </button>
              </div>
            )}

            <div className="nm-section">
              <button className="nm-item" onClick={toggleTheme}>
                {theme === 'dark' ? <><Sun size={18} /> Modo claro</> : <><Moon size={18} /> Modo oscuro</>}
              </button>
            </div>

            {/* Logo pie del menu */}
            <div className="nm-footer">
              <img
                src={mediaPath('nombrelogo2.webp')}
                alt="Apolo Vibes 3D"
                loading="lazy"
                decoding="async"
                width="512"
                height="171"
                onClick={() => handleMobileNav('/')}
              />
            </div>
          </div>
        </div>,
        document.body
      )}

      {solicitarLogin && <LoginModal onClose={cerrarLogin} />}

      {seguridadOpen && <SeguridadModal onClose={() => setSeguridadOpen(false)} />}

      {confirmarLogout && createPortal(
        <ConfirmModal
          onConfirm={handleLogout}
          onCancel={() => setConfirmarLogout(false)}
          mensaje="Vas a cerrar tu sesión en Apolo Vibes. ¿Seguro?"
        />,
        document.body
      )}
    </header>
  )
}