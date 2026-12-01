import { useState, useRef, useEffect } from 'react'
import { useTheme } from '../context/ThemeContext.jsx'
import { Check, ChevronDown } from 'lucide-react'

export default function SelectOpciones({
  id,
  options,
  value,
  onChange,
  placeholder = 'Selecciona una opción',
  disabled = false,
  onAbierto,
}) {
  const { theme } = useTheme()
  const [abierto, setAbierto] = useState(false)
  const [hoverIdx, setHoverIdx] = useState(-1)
  const [coords, setCoords] = useState(null)
  const contRef = useRef(null)
  const botonRef = useRef(null)
  const listaRef = useRef(null)

  function cerrar() {
    setAbierto(false)
    setHoverIdx(-1)
  }

  function actualizarCoords() {
    const boton = botonRef.current
    if (!boton) return
    const rect = boton.getBoundingClientRect()
    const espacioAbajo = window.innerHeight - rect.bottom
    const espacioArriba = rect.top
    const maxLista = 180
    const abrirArriba = espacioAbajo < 140 && espacioArriba > espacioAbajo
    setCoords({
      left: rect.left,
      width: rect.width,
      top: abrirArriba ? undefined : rect.bottom,
      bottom: abrirArriba ? window.innerHeight - rect.top : undefined,
      maxHeight: Math.max(90, Math.min(maxLista, (abrirArriba ? espacioArriba : espacioAbajo) - 8)),
      abrirArriba,
    })
  }

  useEffect(() => {
    function clickFuera(e) {
      const dentroBoton = contRef.current?.contains(e.target)
      const dentroLista = listaRef.current?.contains(e.target)
      if (!dentroBoton && !dentroLista) cerrar()
    }
    function tecla(e) {
      if (e.key === 'Escape') cerrar()
    }
    document.addEventListener('mousedown', clickFuera)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', clickFuera)
      document.removeEventListener('keydown', tecla)
    }
  }, [])

  useEffect(() => {
    if (disabled) cerrar()
  }, [disabled])

  useEffect(() => {
    if (!abierto || disabled) return undefined
    actualizarCoords()
    const onCambio = () => actualizarCoords()
    window.addEventListener('resize', onCambio)
    window.addEventListener('scroll', onCambio, true)
    return () => {
      window.removeEventListener('resize', onCambio)
      window.removeEventListener('scroll', onCambio, true)
    }
  }, [abierto, disabled])

  const esOscuro = theme === 'dark'
  const fondo = esOscuro ? 'var(--surface)' : '#ffff'
  const texto = esOscuro ? 'var(--text)' : 'var(--surface)'
  const lista = options || []
  const valores = lista.map(o => (typeof o === 'string' ? o : o.value))
  const sinSeleccion = value == null || !valores.includes(value)
  const opSeleccionada = lista.find(o => (typeof o === 'string' ? o : o.value) === value)
  const etiquetaSeleccion = opSeleccionada
    ? (typeof opSeleccionada === 'string' ? opSeleccionada : opSeleccionada.label)
    : ''

  function toggle() {
    const nuevo = !abierto
    setAbierto(nuevo)
    setHoverIdx(-1)
    if (nuevo) {
      requestAnimationFrame(() => {
        actualizarCoords()
        botonRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      })
      onAbierto?.()
    }
  }

  return (
    <div ref={contRef} style={{ position: 'relative' }}>
      <button
        id={id}
        ref={botonRef}
        type="button"
        disabled={disabled}
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={abierto && !disabled}
        aria-disabled={disabled}
        style={{
          width: '100%',
          fontFamily: 'var(--font-body)',
          background: fondo,
          border: `1px solid ${abierto ? 'var(--gold)' : 'var(--line)'}`,
          color: sinSeleccion ? 'var(--text-dim)' : texto,
          borderRadius: abierto ? (coords?.abrirArriba ? '0 0 8px 8px' : '8px 8px 0 0') : 8,
          padding: '10px 12px',
          fontSize: 14,
          textAlign: 'left',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? .45 : 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        {sinSeleccion ? placeholder : etiquetaSeleccion}
        <ChevronDown
          size={16}
          style={{ flexShrink: 0, transition: 'transform .15s', transform: abierto ? 'rotate(180deg)' : undefined }}
        />
      </button>

      {abierto && !disabled && coords && (
        <ul
          ref={listaRef}
          role="listbox"
          style={{
            position: 'fixed',
            top: coords.top,
            bottom: coords.bottom,
            left: coords.left,
            width: coords.width,
            margin: 0,
            padding: 0,
            listStyle: 'none',
            background: fondo,
            border: '1px solid var(--gold)',
            borderTop: coords.abrirArriba ? '1px solid var(--gold)' : 'none',
            borderBottom: coords.abrirArriba ? 'none' : '1px solid var(--gold)',
            borderRadius: coords.abrirArriba ? '8px 8px 0 0' : '0 0 8px 8px',
            overflow: 'hidden',
            zIndex: 10050,
            boxShadow: '0 10px 24px rgba(0,0,0,.15)',
            maxHeight: coords.maxHeight,
            overflowY: 'auto',
          }}
        >
          {lista.map((op, idx) => {
            const valor = typeof op === 'string' ? op : op.value
            const etiqueta = typeof op === 'string' ? op : op.label
            const seleccionado = valor === value
            const sobre = idx === hoverIdx
            return (
              <li
                key={valor}
                role="option"
                aria-selected={seleccionado}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(-1)}
              >
                <button
                  type="button"
                  onClick={() => { onChange(valor); cerrar() }}
                  style={{
                    width: '100%',
                    background: sobre ? 'var(--accent-soft)' : 'transparent',
                    border: 'none',
                    padding: '10px 12px',
                    fontSize: 14,
                    fontFamily: 'var(--font-body)',
                    color: seleccionado ? 'var(--accent)' : texto,
                    fontWeight: seleccionado ? 600 : 400,
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span>{etiqueta}</span>
                  {seleccionado && <Check size={14} strokeWidth={2.5} style={{ flexShrink: 0 }} />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
