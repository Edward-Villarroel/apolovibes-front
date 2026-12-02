import { useNavigate } from 'react-router-dom'
import { mediaPath } from '../utils/media.js'
import { useTheme } from '../context/ThemeContext.jsx'


const FONDO_CLARO = '#faf9f7'
const FONDO_OSCURO = 'var(--bg)' 

function recursosSegunTema(tema) {
  const oscuro = tema === 'dark'
  return {
    src: mediaPath(oscuro ? '404-oscuro.webp' : '404.webp'),
    fondo: oscuro ? FONDO_OSCURO : FONDO_CLARO,
  }
}

function temaDesdeDocumento() {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}
const MASCARA_BORDES = [
  'linear-gradient(to right, transparent 0, #000 6%, #000 94%, transparent 100%)',
  'linear-gradient(to bottom, transparent 0, #000 6%, #000 94%, transparent 100%)',
].join(', ')

const estiloBotonPrimario = {
  background: 'var(--accent)',
  color: '#fff',
  border: 'none',
  borderRadius: 10,
  padding: '10px 22px',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  transition: 'opacity .2s',
}

const bajarOpacidad = (e) => { e.currentTarget.style.opacity = '0.85' }
const subirOpacidad = (e) => { e.currentTarget.style.opacity = '1' }


const ESTILOS_404 = `
  .nf-marco {
    position: relative;
    width: min(100%, 87vh);
    aspect-ratio: 3 / 2;
  }

  .nf-img {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: contain;
  }

  .nf-acciones {
    position: absolute;
    right: 5%;
    bottom: 8%;
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  .nf-inicio {
    position: absolute;
    left: 79%;
    top: 76%;
    transform: translate(-50%, -50%);
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: stretch;
  }

  @media (max-width: 768px) {
    .nf-marco {
      width: 100%;
      max-width: 560px;
      aspect-ratio: auto;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 24px;
    }

    .nf-img {
      height: auto;
      aspect-ratio: 3 / 2;
    }

    .nf-acciones {
      position: static;
      flex-direction: column;
      flex-wrap: nowrap;
      width: 100%;
      max-width: 320px;
    }

    .nf-acciones button {
      width: 100%;
      min-height: 44px;
    }

    .nf-inicio {
      position: static;
      transform: none;
      width: 100%;
      max-width: 320px;
    }

    .nf-inicio button {
      width: 100%;
      min-height: 44px;
    }
  }
`

function ContenidoNotFound({ mostrarCatalogo }) {
  const navegar = useNavigate()
  const { theme } = useTheme()
  const { src, fondo } = recursosSegunTema(theme)

  return (
    <div
      style={{
        width: '100%',
        flex: 1,
        marginBottom: '-60px',
        minHeight: '58vh',
        backgroundColor: fondo,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <style>{ESTILOS_404}</style>

      <div className="nf-marco">
        <img
          className="nf-img"
          src={src}
          alt="Error 404: esta página no existe"
          loading="lazy"
          decoding="async"
          style={{
            WebkitMaskImage: MASCARA_BORDES,
            maskImage: MASCARA_BORDES,
            WebkitMaskComposite: 'source-in',
            maskComposite: 'intersect',
          }}
        />

        <div className="nf-inicio">
          <button
            type="button"
            onClick={() => navegar('/', { replace: true })}
            style={estiloBotonPrimario}
            onMouseEnter={bajarOpacidad}
            onMouseLeave={subirOpacidad}
          >
            Volver al inicio
          </button>

          {mostrarCatalogo && (
            <button
              type="button"
              onClick={() => navegar('/categorias', { replace: true })}
              style={estiloBotonPrimario}
              onMouseEnter={bajarOpacidad}
              onMouseLeave={subirOpacidad}
            >
              Ver catálogo
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function PantallaCompletaNotFound() {
  const { src, fondo } = recursosSegunTema(temaDesdeDocumento())

  return (
    <div
      style={{
        backgroundColor: fondo,
        width: '100%',
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '40px 20px',
      }}
    >
      <style>{ESTILOS_404}</style>

      <div className="nf-marco">
        <img
          className="nf-img"
          src={src}
          alt="Error 404: esta página no existe"
          loading="eager"
          decoding="async"
          style={{
            WebkitMaskImage: MASCARA_BORDES,
            maskImage: MASCARA_BORDES,
            WebkitMaskComposite: 'source-in',
            maskComposite: 'intersect',
          }}
        />
        <div className="nf-acciones">
          <button
            type="button"
            onClick={() => window.location.assign(import.meta.env.BASE_URL)}
            style={estiloBotonPrimario}
            onMouseEnter={bajarOpacidad}
            onMouseLeave={subirOpacidad}
          >
            Volver al inicio
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              background: 'none',
              color: '#5A6B7D',
              border: '1px solid #5A6B7D',
              borderRadius: 10,
              padding: '10px 22px',
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'border-color .2s, color .2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--accent)'
              e.currentTarget.style.color = 'var(--accent)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#5A6B7D'
              e.currentTarget.style.color = '#5A6B7D'
            }}
          >
            Recargar la página
          </button>
        </div>
      </div>
    </div>
  )
}

export default function NotFound({ completo = false, mostrarCatalogo = false }) {
  return completo
    ? <PantallaCompletaNotFound />
    : <ContenidoNotFound mostrarCatalogo={mostrarCatalogo} />
}