import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Pencil, RefreshCw, AlertTriangle, Eye, Search, ChevronLeft, ChevronRight,
  X, CircleCheck, Package, Truck, Store, User, Phone, Mail, Clock, Check,
  FileText, Building2, Briefcase, ClipboardList, Bell,
} from 'lucide-react';
import { pedidosApi, TRANSPORTISTAS } from '../../services/orders.js';
import ConfirmModal from '../../components/ConfirmModal.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { mediaPath, urlMedia } from '../../utils/media.js';
import { useBloqueoScroll } from '../../hooks/useBloqueoScroll.js';
import { adminCache } from '../../utils/adminCache.js';

const ETIQUETAS_ESTADO = {
  pendiente: 'Pendiente',
  en_produccion: 'En preparación',
  enviado: 'Enviado',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

const URL_TUU_FACTURAS = 'https://accounts.haulmer.com/realms/haulmer-users/protocol/openid-connect/auth?client_id=workspace-prod&redirect_uri=https%3A%2F%2Fespacio.haulmer.com%2F&state=0d3b319c-6a9c-4f48-9aec-e6a943474956&response_mode=fragment&response_type=code&scope=openid&nonce=944fbcd0-ed17-4348-849f-1c2aee35c50f&code_challenge=CGbVZtYzBNzMg7V4vn1n8pEH3Y2VNUCr90ElTkjpIyw&code_challenge_method=S256'

const ESTILO_ESTADO = {
  pendiente: { bg: '#FFF1D6', color: '#7A4B00' },
  en_produccion: { bg: '#DCE9FF', color: '#123F8C' },
  enviado: { bg: '#E3DCFF', color: '#3C2A8C' },
  entregado: { bg: '#D7F5D3', color: '#0F5A0B' },
  cancelado: { bg: '#FFD9D9', color: '#8C1212' },
};

const ESTILO_LISTO_RETIRO = { bg: 'var(--accent)', color: '#fff' };

const ETIQUETA_ENTREGA = {
  envio: 'Envío a domicilio',
  retiro: 'Retiro',
};

const DIRECCION_RETIRO = 'Álvarez 1106, Viña del Mar';


const LOGOS_TRANSPORTISTA = {
  starken: 'starken-logo.webp',
  bluexpress: 'bluexpress-logo.webp',
};


const FONDO_TRANSPORTISTA = {
  starken: 'var(--green, #22c55e)',
  bluexpress: '#b6ebfc',
};


const ESTILO_BADGE = {
  display: 'inline-block', padding: '4px 10px', borderRadius: 999,
  fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap',
};


const ESTADOS_DESPACHO = {
  sin_despacho: { texto: 'Sin despacho', bg: 'var(--surface-3)', color: 'var(--text-on-bg)' },
  en_despacho: { texto: 'En despacho', bg: 'rgba(250,204,21,.16)', color: '#b45309' },
  ingresado: { texto: 'Ingresado', bg: 'rgba(250,204,21,.16)', color: '#b45309' },
  en_transito: { texto: 'En tránsito', bg: 'rgba(59,130,246,.16)', color: '#1d4ed8' },
  en_bodega_sucursal: { texto: 'En bodega sucursal', bg: 'rgba(139,92,246,.16)', color: '#6d28d9' },
  en_ruta_de_entrega: { texto: 'En ruta de entrega', bg: 'rgba(14,165,233,.16)', color: '#0369a1' },
  entregado: { texto: 'Entregado', bg: 'rgba(34,197,94,.16)', color: 'var(--green, #22c55e)' },
};

const normalizarEstado = (valor) =>
  String(valor ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '_');

function BadgeDespacho({ estado }) {
  const clave = normalizarEstado(estado)
  const estilo = ESTADOS_DESPACHO[clave] || ESTADOS_DESPACHO.en_despacho
  return <span style={{ ...ESTILO_BADGE, background: estilo.bg, color: estilo.color }}>{estilo.texto}</span>
}

function etiquetaEstado(estado, entrega) {
  if (estado === 'enviado' && entrega === 'retiro') return 'Listo para retirar';
  return ETIQUETAS_ESTADO[estado] || estado;
}

const formatoPesos = (valor) => '$' + Number(valor).toLocaleString('es-CL');

const fechaTexto = (f) => f ? new Date(f).toLocaleDateString('es-CL') : '—';

function ChipEstado({ pedido, onClick }) {
  const estiloBase = {
    display: 'inline-block', padding: '4px 10px', borderRadius: 999,
    fontSize: 11, fontWeight: 600, cursor: onClick ? 'pointer' : 'default',
    whiteSpace: 'nowrap',
  }
  if (pedido.estado === 'entregado') {
    return (
      <span style={{ ...estiloBase, background: 'rgba(34,197,94,.16)', color: 'var(--green, #22c55e)' }}>
        Entregado
      </span>
    )
  }
  if (pedido.estado === 'cancelado') {
    return (
      <span style={{ ...estiloBase, background: 'var(--surface-3)', color: 'var(--text-on-bg)' }}>
        Cancelado
      </span>
    )
  }

  const esRetiro = pedido.entrega === 'retiro'

  if (esRetiro && pedido.estado !== 'enviado') {
    return (
      <span
        onClick={onClick}
        title="Marcar como listo para retirar"
        style={{ ...estiloBase, background: 'rgba(250,204,21,.16)', color: '#b45309' }}
      >
        Marcar listo para retirar
      </span>
    )
  }

  return (
    <span
      onClick={onClick}
      title="Marcar como entregado"
      style={{ ...estiloBase, background: 'rgba(34,197,94,.16)', color: 'var(--green, #22c55e)' }}
    >
      Marcar entregado
    </span>
  )
}

function LogoModal({ archivo = 'apolo-vibes-logo.webp', alt = 'Logo' }) {
  return (
    <img
      src={mediaPath(archivo)}
      alt={alt}
      style={{ display: 'block', margin: '0 auto 12px', width: 100, height: 100, objectFit: 'contain' }}
    />
  )
}


function LogoTransportista({ valor, label }) {
  const [fallo, setFallo] = useState(false);
  const archivo = LOGOS_TRANSPORTISTA[valor];

  if (!archivo || fallo) {
    return (
      <span style={{ fontSize: 13, fontWeight: 600, color: valor === 'starken' ? '#06210f' : '#123F8C' }}>
        {label}
      </span>
    );
  }

  return (
    <img
      src={mediaPath(archivo)}
      alt={label}
      onError={() => setFallo(true)}
      draggable={false}
      style={{ display: 'block', height: 24, maxWidth: '100%', width: 'auto', objectFit: 'contain' }}
    />
  );
}

const PASOS = ['pendiente', 'en_produccion', 'enviado', 'entregado'];

const COLOR_TEXTO = '#FFFFFF';
const COLOR_APAGADO = '#B9C6DA';
const FONDO_TARJETA = 'rgba(255,255,255,.06)';
const FONDO_TARJETA_FACTURA = '#fa7e1949'
const LINEA = 'rgba(255,255,255,.18)';
const ACENTO = '#FA7F19';

const fechaLarga = (f) =>
  f ? new Date(f).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';

function etiquetaPaso(paso, entrega) {
  if (paso === 'enviado' && entrega === 'retiro') return 'Listo para retirar';
  return ETIQUETAS_ESTADO[paso];
}

function formatoTelefono(t) {
  const limpio = String(t || '').replace(/\s+/g, '');
  const m = limpio.match(/^\+569(\d{4})(\d{4})$/);
  return m ? `+56 9 ${m[1]} ${m[2]}` : (t || '');
}

const imagenesPrecargadas = new Set();

function precargarImagenes(urls) {
  return Promise.all(
    urls.map(
      (url) =>
        new Promise((resolve) => {
          const img = new Image();
          img.src = url;
          const listo = () => {
            imagenesPrecargadas.add(img);
            resolve();
          };
          if (img.decode) img.decode().then(listo, listo);
          else {
            img.onload = img.onerror = listo;
          }
        })
    )
  );
}

function LineaEstado({ estado, entrega, tieneSeguimiento }) {
  if (estado === 'cancelado') return null;

  let estadoEfectivo = estado;

  if (tieneSeguimiento && (estadoEfectivo === 'pendiente' || estadoEfectivo === 'en_produccion')) {
    estadoEfectivo = 'enviado';
  }

  const actual = Math.max(0, PASOS.indexOf(estadoEfectivo));
  const DIAMETRO = 30;

  return (
    <div style={{ display: 'flex', marginBottom: 24 }}>
      {PASOS.map((paso, i) => {
        const hecho = i < actual;
        const activo = i === actual;
        const encendido = hecho || activo;
        return (
          <div
            key={paso}
            style={{
              flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
              gap: 10, position: 'relative',
            }}
          >
            {i > 0 && (
              <div style={{
                position: 'absolute', top: DIAMETRO / 2 - 1.5, right: '50%', width: '100%', height: 3,
                borderRadius: 2,
                background: i <= actual ? ACENTO : LINEA,
              }} />
            )}
            <div style={{
              position: 'relative', width: DIAMETRO, height: DIAMETRO, borderRadius: '50%', boxSizing: 'border-box',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: encendido ? ACENTO : 'var(--surface)',
              border: encendido ? 'none' : '2px solid rgba(255,255,255,.3)',
              boxShadow: activo ? '0 0 0 6px rgba(250,127,25,.25)' : 'none',
              zIndex: 1,
            }}>
              {hecho && <Check size={18} color="#FFFFFF" strokeWidth={3.5} />}
            </div>
            <span style={{
              fontSize: 12, textAlign: 'center', lineHeight: 1.3,
              color: encendido ? COLOR_TEXTO : COLOR_APAGADO,
              fontWeight: activo ? 700 : 400,
            }}>
              {etiquetaPaso(paso, entrega)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function FilaDato({ icono: Icono, etiqueta, valor }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
      <Icono size={16} color={COLOR_APAGADO} style={{ marginTop: 2, flexShrink: 0 }} />
      <span style={{ fontSize: 13, color: COLOR_TEXTO, wordBreak: 'break-word' }}>
        {etiqueta && <span style={{ color: COLOR_APAGADO }}>{etiqueta}: </span>}
        {valor}
      </span>
    </div>
  );
}

function DetalleModal({ pedido, onClose, onCancelar }) {
  useBloqueoScroll();
  const [estado, setEstado] = useState(pedido.estado);
  const [confirmarCancelacion, setConfirmarCancelacion] = useState(false);
  const [errorCancelacion, setErrorCancelacion] = useState(null);
  const [avisando, setAvisando] = useState(false);
  const [errorAviso, setErrorAviso] = useState(null);
  const [avisoEnviado, setAvisoEnviado] = useState(
    Boolean(pedido.aviso_cancelacion_en),
  );
  const [abriendoTuu, setAbriendoTuu] = useState(false);
  const puedeCancelar = estado === 'pendiente' || estado === 'en_produccion';
  const cliente = pedido.cliente || {};
  const esFactura = cliente.tipoDocumento === 'factura';
  const esRetiro = pedido.entrega === 'retiro';
  const itemsPedido = pedido.items || [];
  const estilo = (estado === 'enviado' && pedido.entrega === 'retiro')
    ? ESTILO_LISTO_RETIRO
    : (ESTILO_ESTADO[estado] || { bg: '#E5E7EB', color: '#374151' });
  const IconoEstado = estado === 'entregado' ? CircleCheck : estado === 'cancelado' ? X : Clock;

  const neto = Math.round(Number(pedido.total) / 1.19);
  const iva = Number(pedido.total) - neto;
  const descuentoProductos = pedido.descuento_productos != null
    ? Number(pedido.descuento_productos)
    : itemsPedido.reduce((acc, item) => {
      const original = Number(item.precio_original || 0);
      const precio = Number(item.precio_unitario || 0);
      return original > precio && precio > 0
        ? acc + (original - precio) * Number(item.cantidad || 1)
        : acc;
    }, 0);
  const descuentoCupon = pedido.descuento_cupon != null
    ? Number(pedido.descuento_cupon)
    : Number(pedido.descuento || pedido.monto_cupon || 0);
  const cuponCodigo = pedido.cupon_codigo || pedido.codigo_cupon || pedido.cupon?.codigo || '';

  const nombreCompleto = [cliente.nombre, cliente.apellido].filter(Boolean).join(' ').trim();
  const lineaCalle = [cliente.direccion, cliente.numero, cliente.dpto].filter(Boolean).join(' ').trim();
  const lineaZona = [cliente.comuna, cliente.region].filter(Boolean).join(', ');
  const lineaPostal = cliente.codigoPostal ? ` · ${cliente.codigoPostal}` : '';

  const datos = [
    nombreCompleto && { icono: User, valor: nombreCompleto },
    cliente.telefono && { icono: Phone, valor: formatoTelefono(cliente.telefono) },
    cliente.email && { icono: Mail, valor: cliente.email },
    ...(esFactura
      ? [
        cliente.rut && { icono: FileText, etiqueta: 'RUT', valor: cliente.rut },
        cliente.razonSocial && { icono: Building2, etiqueta: 'Razón social', valor: cliente.razonSocial },
        cliente.giro && { icono: Briefcase, etiqueta: 'Giro', valor: cliente.giro },
      ]
      : []),
  ].filter(Boolean);

  const [imagenesListas, setImagenesListas] = useState(false);

  useEffect(() => {
    let cancelado = false;
    const urls = itemsPedido
      .map((i) => (i.imagen ? urlMedia(i.imagen) : null))
      .filter(Boolean);

    Promise.race([
      precargarImagenes(urls),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]).then(() => {
      if (!cancelado) setImagenesListas(true);
    });
    return () => { cancelado = true; };
  }, [pedido.id]);

  async function cancelarPedido() {
    setErrorCancelacion(null);
    try {
      await onCancelar(pedido);
      setEstado('cancelado');
      setConfirmarCancelacion(false);
    } catch (err) {
      setErrorCancelacion(err.message);
      setConfirmarCancelacion(false);
    }
  }

  async function informarCliente() {
    setAvisando(true);
    setErrorAviso(null);
    try {
      await pedidosApi.informarCancelacion(pedido.id);
      setAvisoEnviado(true);
    } catch (err) {
      setErrorAviso(err.message);
    } finally {
      setAvisando(false);
    }
  }

  function irATuu() {
    if (abriendoTuu) return;
    setAbriendoTuu(true);
    window.open(URL_TUU_FACTURAS, '_blank', 'noopener,noreferrer');
    setTimeout(() => setAbriendoTuu(false), 200);
  }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.49)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 9999, backdropFilter: 'blur(4px)', padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          position: 'relative', background: 'var(--surface)', borderRadius: 16,
          width: '100%', maxWidth: 480, boxShadow: '0 20px 60px rgba(0,0,0,.3)',
          textAlign: 'left', maxHeight: '90vh', boxSizing: 'border-box',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <style>{`
          @keyframes pedidos-spin { to { transform: rotate(360deg); } }
          .modal-scroll::-webkit-scrollbar { width: 6px; }
          .modal-scroll::-webkit-scrollbar-track { background: transparent; margin: 8px 0; }
          .modal-scroll::-webkit-scrollbar-thumb { background: var(--line); border-radius: 3px; }
          .modal-scroll::-webkit-scrollbar-thumb:hover { background: var(--text-dim); }
          .modal-scroll { scrollbar-gutter: stable; }
        `}</style>

        {/* Header */}
        <div style={{
          flexShrink: 0,
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 8,
          padding: '18px 52px 14px', background: 'var(--surface)',
          borderBottom: `1px solid ${LINEA}`,
        }}>
          <img
            src={mediaPath('apolo-vibes-logo.webp')}
            alt="Apolo Vibes"
            style={{ display: 'block', height: 64, width: 'auto', objectFit: 'contain', marginBottom: -6 }}
          />

          <h3 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: COLOR_TEXTO }}>
            Pedido #{pedido.id.slice(0, 8).toUpperCase()}
          </h3>
          <p style={{ margin: 0, fontSize: 13, color: COLOR_APAGADO }}>
            {fechaLarga(pedido.fecha)}
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: estilo.bg, color: estilo.color,
              fontSize: 12, fontWeight: 600, padding: '5px 12px', borderRadius: 999,
            }}>
              <IconoEstado size={14} />
              {etiquetaEstado(estado, pedido.entrega)}
            </span>
          </div>
        </div>


        <div className="modal-scroll" style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
          <div style={{ padding: '20px 24px 0' }}>

            <LineaEstado estado={estado} entrega={pedido.entrega} tieneSeguimiento={!!pedido.codigo_seguimiento} />

            <div style={{
              display: 'flex', gap: 12, background: FONDO_TARJETA,
              borderRadius: 12, padding: 14, marginBottom: 20,
            }}>
              <div style={{
                width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                background: 'rgba(250,127,25,.18)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {esRetiro ? <Store size={20} color={ACENTO} /> : <Truck size={20} color={ACENTO} />}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: COLOR_TEXTO }}>
                  {esRetiro ? 'Retiro en tienda' : (ETIQUETA_ENTREGA[pedido.entrega] || pedido.entrega)}
                </div>
                {esRetiro ? (
                  <div style={{ marginTop: 2, fontSize: 13, color: COLOR_APAGADO }}>{DIRECCION_RETIRO}</div>
                ) : (
                  <div style={{ marginTop: 2, fontSize: 13, color: COLOR_APAGADO, lineHeight: 1.5 }}>
                    {lineaCalle && <div>{lineaCalle}</div>}
                    {(lineaZona || lineaPostal) && <div>{lineaZona}{lineaPostal}</div>}
                    {pedido.codigo_seguimiento && (
                      <div style={{ marginTop: 4, fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                        {pedido.transportista === 'bluexpress' ? 'Bluexpress' : 'Starken'} · {pedido.codigo_seguimiento}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Productos */}
            <div style={{ borderTop: `1px solid ${LINEA}` }}>
              {!imagenesListas ? (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '32px 0', minHeight: itemsPedido.length * 60 }}>
                  <RefreshCw
                    size={28}
                    color="var(--accent, #FA7F19)"
                    strokeWidth={2.5}
                    style={{ animation: 'pedidos-spin 1s linear infinite' }}
                  />
                </div>
              ) : (
                itemsPedido.map((item, i) => (
                  <div
                    key={`${item.producto_id}-${item.color || ''}-${i}`}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 14, padding: '14px 0',
                      borderBottom: `1px solid ${LINEA}`,
                    }}
                  >
                    <div style={{
                      width: 56, height: 56, borderRadius: 10, background: '#FFFFFF', flexShrink: 0,
                      overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {item.imagen ? (
                        <img
                          src={urlMedia(item.imagen)}
                          alt={item.nombre || 'Producto'}
                          loading="eager" decoding="sync" width="56" height="56"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <Package size={24} color="#8A94A3" />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 600, color: COLOR_TEXTO }}>
                        {item.nombre || 'Producto'}
                      </div>
                      <div style={{ fontSize: 13, color: COLOR_APAGADO }}>
                        {[item.color, `${item.cantidad} ${item.cantidad === 1 ? 'unidad' : 'unidades'}`].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 600, color: COLOR_TEXTO, whiteSpace: 'nowrap' }}>
                        {formatoPesos(item.precio_unitario * item.cantidad)}
                      </div>
                      <div style={{ fontSize: 12, color: COLOR_APAGADO, whiteSpace: 'nowrap' }}>
                        {formatoPesos(item.precio_unitario)} c/u
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Totales */}
            <div style={{ padding: '14px 0 18px' }}>
              {descuentoCupon > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#22c55e', marginBottom: 6 }}>
                  <span>Cupón de descuento{cuponCodigo ? ` (${cuponCodigo})` : ''}</span>
                  <span>- {formatoPesos(descuentoCupon)}</span>
                </div>
              )}
              {descuentoProductos > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#22c55e', marginBottom: 6 }}>
                  <span>Descuento</span>
                  <span>- {formatoPesos(descuentoProductos)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: COLOR_APAGADO, marginBottom: 6 }}>
                <span>Monto neto</span>
                <span>{formatoPesos(neto)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: COLOR_APAGADO, marginBottom: 12 }}>
                <span>IVA (19%)</span>
                <span>{formatoPesos(iva)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: 14, color: COLOR_TEXTO }}>Total</span>
                <span style={{ fontSize: 24, fontWeight: 700, color: COLOR_TEXTO }}>{formatoPesos(pedido.total)}</span>
              </div>
            </div>

            {/* Datos del cliente */}
            {datos.length > 0 && (
              <div style={{ background: FONDO_TARJETA, borderRadius: 12, padding: 14, marginBottom: 18 }}>
                <p style={{ margin: '0 0 10px', fontSize: 13, fontWeight: 600, color: COLOR_APAGADO }}>
                  {esFactura ? 'Datos de facturación' : 'Datos del cliente'}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {datos.map((d, i) => (
                    <FilaDato key={i} icono={d.icono} etiqueta={d.etiqueta} valor={d.valor} />
                  ))}
                </div>
              </div>
            )}

            {/* Gestion de factura */}
            {estado === 'entregado' && esFactura && (
              <div style={{ background: FONDO_TARJETA_FACTURA, border: '1px solid rgba(250,127,25,.4)', borderRadius: 12, padding: 14, marginBottom: 18 }}>
                <p style={{ margin: '0 0 6px', fontSize: 13, fontWeight: 600, color: '#FFB877', textAlign: 'center' }}>
                  Pedido con factura
                </p>
                <p style={{ margin: '0 0 12px', textAlign: 'center', fontSize: 12, color: COLOR_APAGADO, lineHeight: 1.5 }}>
                  Este pedido fue pagado con factura. Emítela o revisa su estado en Tuu con los datos de facturación de arriba.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <button
                    type="button"
                    onClick={irATuu}
                    disabled={abriendoTuu}
                    style={{
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                      padding: '9px 14px', borderRadius: 10,
                      border: '1px solid #2b59a3',
                      background: 'var(--surface-2)',
                      color: '#fff', fontSize: 13, fontWeight: 600,
                      cursor: abriendoTuu ? 'wait' : 'pointer',
                      opacity: abriendoTuu ? 0.7 : 1,
                      transition: 'opacity .15s'
                    }}
                  >
                    <span>{abriendoTuu ? 'Reedireccionado a ' : 'Gestionar factura en '}</span>
                    <img src={mediaPath('tuu.webp')} alt="Tuu" style={{ height: 16, verticalAlign: 'middle' }} />
                  </button>
                </div>
              </div>
            )}

            {/* Cancelar pedido*/}
            {puedeCancelar && (
              <div style={{
                background: 'rgba(140,18,18,.12)', border: '1px solid rgba(255,90,90,.35)',
                borderRadius: 12, padding: 14, marginBottom: 18,
              }}>
                <p style={{ margin: '0 0 6px', fontSize: 13, fontWeight: 600, color: '#FF9B9B', textAlign: 'center' }}>
                  ¿Necesitas cancelar este pedido?
                </p>
                <p style={{ margin: '0 0 12px', textAlign: 'center', fontSize: 12, color: COLOR_APAGADO, lineHeight: 1.5 }}>
                  Opción disponible solo hasta antes del despacho del pedido. Si el pedido ya salió, no se puede cancelar.
                </p>
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <button
                    type="button"
                    onClick={() => { setErrorCancelacion(null); setConfirmarCancelacion(true) }}
                    style={{
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                      padding: '9px 14px', borderRadius: 10,
                      border: '1px solid rgba(255,90,90,.45)', background: 'rgba(140,18,18,.18)',
                      color: '#FF9B9B', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                    }}
                  >
                    Cancelar pedido
                  </button>
                </div>

                {errorCancelacion && (
                  <p style={{ margin: '10px 0 0', fontSize: 12, color: '#FF9B9B' }}>{errorCancelacion}</p>
                )}
              </div>
            )}

            {/* Anulación en Tuu */}
            {estado === 'cancelado' && (
              <div style={{
                background: 'rgba(22,189,16,.10)', border: '1px solid rgba(22,189,16,.30)',
                borderRadius: 12, padding: 14, marginBottom: 18,
              }}>
                <p style={{ margin: '0 0 6px', fontSize: 13, fontWeight: 600, color: '#7BE07A', textAlign: 'center' }}>
                  Anulación en Tuu
                </p>
                <p style={{ margin: '0 0 12px', textAlign: 'center', fontSize: 12, color: COLOR_APAGADO, lineHeight: 1.5 }}>
                  {avisoEnviado
                    ? 'El cliente ya tiene el aviso en MisPedidos.'
                    : 'Cuando Tuu acepte la anulación, avísale al cliente: le aparecerá un aviso en MisPedidos.'}
                </p>
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <button
                    type="button"
                    onClick={informarCliente}
                    disabled={avisando || avisoEnviado}
                    style={{
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                      padding: '9px 14px', borderRadius: 10,
                      border: '1px solid rgba(22,189,16,.45)', background: 'rgba(22,189,16,.18)',
                      color: '#7BE07A', fontSize: 13, fontWeight: 600,
                      cursor: avisando || avisoEnviado ? 'not-allowed' : 'pointer',
                      opacity: avisando || avisoEnviado ? 0.6 : 1,
                    }}
                  >
                    <Bell size={14} />
                    {avisoEnviado ? 'Cliente avisado' : avisando ? 'Avisando…' : 'Informar al cliente'}
                  </button>
                </div>
                {errorAviso && (
                  <p style={{ margin: '10px 0 0', fontSize: 12, color: '#FF9B9B' }}>{errorAviso}</p>
                )}
              </div>
            )}

          </div>
        </div>

        {/* Footer fijo con acción de cierre */}
        <div style={{
          flexShrink: 0,
          padding: '14px 36px', background: 'var(--surface)',
          borderTop: `1px solid ${LINEA}`,
        }}>
          <button
            onClick={onClose}
            style={{
              width: '100%', padding: '12px 0', borderRadius: 10, border: 'none',
              background: 'var(--accent)', color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer',
            }}
          >
            Cerrar
          </button>
        </div>

        {confirmarCancelacion && (
          <ConfirmModal
            titulo="Cancelar pedido"
            mensaje={`¿Confirmas que el pedido #${pedido.id.slice(0, 8)} quede cancelado? Esta acción no se puede deshacer.`}
            textoCancelar="No, volver"
            textoConfirmar="Sí, cancelar pedido"
            textoCargando="Cancelando..."
            onConfirm={cancelarPedido}
            onCancel={() => setConfirmarCancelacion(false)}
          />
        )}
      </div>
    </div>
  );
}

function CodigoModal({ pedido, onConfirm, onCancel }) {
  const [transportista, setTransportista] = useState(pedido?.transportista || 'starken');
  const [codigo, setCodigo] = useState(pedido?.codigo_seguimiento || '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  const actual = TRANSPORTISTAS.find(t => t.valor === transportista) || TRANSPORTISTAS[0];

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      await onConfirm(codigo.trim(), transportista);
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.49)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 9999, backdropFilter: 'blur(4px)',
      }}
      onClick={guardando ? undefined : onCancel}
    >
      <div
        style={{
          background: 'var(--surface)', borderRadius: 16, padding: '32px 28px',
          width: '100%', maxWidth: 400, boxShadow: '0 20px 60px rgba(0,0,0,.3)',
          textAlign: 'center',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <LogoModal />
        <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>
          Código de seguimiento
        </h3>
        <p style={{ margin: '0 0 18px', fontSize: 13, color: 'var(--text)' }}>
          Pedido <strong>#{pedido.id.slice(0, 8)}</strong>
        </p>

        <div className="separador-suave" style={{ marginBottom: 18 }} />

        <p style={{ margin: '0 0 8px', fontSize: 12, color: 'var(--text)' }}>
          Empresa de transporte
        </p>
        <div role="radiogroup" aria-label="Empresa de transporte" style={{ display: 'flex', gap: 10, marginBottom: 18 }}>
          {TRANSPORTISTAS.map(t => {
            const activo = transportista === t.valor;
            return (
              <button
                key={t.valor}
                type="button"
                role="radio"
                aria-checked={activo}
                aria-label={t.label}
                title={t.label}
                onClick={() => setTransportista(t.valor)}
                disabled={guardando}
                style={{
                  flex: 1, height: 48, padding: '0 12px', borderRadius: 10, boxSizing: 'border-box',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: guardando ? 'not-allowed' : 'pointer',
                  border: activo ? '2px solid var(--green)' : '2px solid var(--line)',
                  background: FONDO_TRANSPORTISTA[t.valor] || '#FFFFFF',
                  opacity: activo ? 1 : 0.55,
                  filter: activo ? 'none' : 'grayscale(1)',
                  transition: 'opacity .15s ease, filter .15s ease, border-color .15s ease',
                }}
              >
                <LogoTransportista valor={t.valor} label={t.label} />
              </button>
            );
          })}
        </div>

        <p style={{ margin: '0 0 18px', fontSize: 13, color: 'var(--text)' }}>
          {actual.ayuda}
        </p>
        <input
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          placeholder={actual.placeholder}
          maxLength={50}
          autoFocus
          style={{
            width: '100%', padding: '10px 12px', borderRadius: 10,
            border: '1px solid var(--line)', background: 'var(--bg)',
            color: 'var(--text)', fontSize: 14, marginBottom: 14, boxSizing: 'border-box',
          }}
        />
        {error && (
          <p style={{ margin: '0 0 12px', fontSize: 12, color: 'var(--red, #ef4444)' }}>{error}</p>
        )}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={onCancel}
            disabled={guardando}
            style={{
              flex: 1, padding: '10px 0', borderRadius: 10, border: '1px solid var(--line)',
              background: 'transparent', color: 'var(--text)', fontSize: 13, fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Cancelar
          </button>
          <button
            onClick={guardar}
            disabled={guardando || !codigo.trim()}
            style={{
              flex: 1, padding: '10px 0', borderRadius: 10, border: 'none',
              background: 'var(--green)', color: 'var(--text)', fontSize: 13, fontWeight: 600,
              cursor: guardando || !codigo.trim() ? 'not-allowed' : 'pointer',
              opacity: guardando || !codigo.trim() ? 0.5 : 1,
            }}
          >
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Pedidos() {
  const cache = adminCache.get('pedidos')
  const [cargando, setCargando] = useState(!cache);
  const [pedidos, setPedidos] = useState(cache || []);
  const [error, setError] = useState(null);
  const [codigoModal, setCodigoModal] = useState(null);
  const mostrarToast = useToast();
  const [sincronizandoId, setSincronizandoId] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [entregarPedido, setEntregarPedido] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(1);
  const [filasPorPagina, setFilasPorPagina] = useState(6);
  const [listoPedido, setListoPedido] = useState(null);
  const tableRef = useRef(null);

  async function marcarListoRetiro(pedido) {
    try {
      await pedidosApi.cambiarEstado(pedido.id, 'enviado');
      setListoPedido(null);
      mostrarToast(`Pedido #${pedido.id.slice(0, 8)} listo para retirar.`, 'exito');
      await cargar();
    } catch (err) {
      setListoPedido(null);
      mostrarToast(err.message, 'error');
    }
  }

  const cargar = useCallback(async () => {
    if (!adminCache.has('pedidos')) setCargando(true);
    setError(null);
    try {
      const data = await pedidosApi.todos();
      const lista = data.pedidos || [];
      adminCache.set('pedidos', lista);
      setPedidos(lista);
    } catch (err) {
      if (!adminCache.has('pedidos')) setError(err.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar() }, [cargar]);

  const normalizar = (v) =>
    String(v ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const pedidosFiltrados = useMemo(() => {
    const q = normalizar(busqueda.trim());
    if (!q) return pedidos;
    return pedidos.filter(p => {
      const c = p.cliente || {};
      const texto = [
        p.id,
        p.codigo_seguimiento,
        p.transportista,
        p.estado,
        ETIQUETAS_ESTADO[p.estado],
        p.entrega,
        ETIQUETA_ENTREGA[p.entrega],
        p.estado_seguimiento,
        fechaTexto(p.fecha),
        c.nombre,
        c.apellido,
        c.email,
        c.rut,
      ].map(normalizar).join(' ');
      return texto.includes(q);
    });
  }, [pedidos, busqueda]);

  useEffect(() => {
    const calcularFilas = () => {
      const wrap = tableRef.current;
      if (!wrap) return;

      const filaEjemplo = wrap.querySelector('tbody tr');
      const alturaFila = filaEjemplo ? filaEjemplo.getBoundingClientRect().height : 60;
      const alturaHeader = wrap.querySelector('thead')?.getBoundingClientRect().height || 40;

      const top = wrap.getBoundingClientRect().top + window.scrollY;
      const alturaPaginacion = 120;
      const disponible = window.innerHeight - top - alturaHeader - alturaPaginacion;

      const base = Math.floor(disponible / alturaFila);
      const maximo = window.innerWidth < 768 ? 5 : 30;
      setFilasPorPagina(Math.max(3, Math.min(base, maximo)));
    };
    calcularFilas();
    window.addEventListener('resize', calcularFilas);
    return () => window.removeEventListener('resize', calcularFilas);
  }, [cargando, pedidos.length, pedidosFiltrados.length]);

  useEffect(() => { setPagina(1) }, [busqueda]);

  const totalPaginas = Math.max(1, Math.ceil(pedidosFiltrados.length / filasPorPagina));

  useEffect(() => {
    if (pagina > totalPaginas) setPagina(totalPaginas);
  }, [totalPaginas, pagina]);

  const pedidosPagina = useMemo(() => {
    const inicio = (pagina - 1) * filasPorPagina;
    return pedidosFiltrados.slice(inicio, inicio + filasPorPagina);
  }, [pedidosFiltrados, pagina, filasPorPagina]);

  useEffect(() => {
    const urls = pedidosPagina
      .flatMap((p) => p.items || [])
      .map((i) => (i.imagen ? urlMedia(i.imagen) : null))
      .filter(Boolean);
    precargarImagenes(urls);
  }, [pedidosPagina]);


  async function registrarCodigo(pedido, codigo, transportista) {
    await pedidosApi.registrarSeguimiento(pedido.id, codigo, transportista);
    setCodigoModal(null);
    mostrarToast('Código de seguimiento guardado.', 'exito');
    await cargar();
  }

  async function sincronizar(pedido) {
    setSincronizandoId(pedido.id);
    try {
      const data = await pedidosApi.sincronizarSeguimiento(pedido.id);
      const estado = data.codigo_seguimiento
        ? (data.estado_seguimiento || 'Sin datos de Starken')
        : 'Sin código de seguimiento';
      mostrarToast(`Seguimiento #${data.id.slice(0, 8)}: ${estado}`, 'exito');
      await cargar();
    } catch (err) {
      mostrarToast(err.message, 'error');
    } finally {
      setSincronizandoId(null);
    }
  }

  async function marcarEntregado(pedido) {
    try {
      await pedidosApi.cambiarEstado(pedido.id, 'entregado');
      setEntregarPedido(null);
      mostrarToast(`Pedido #${pedido.id.slice(0, 8)} marcado como entregado.`, 'exito');
      await cargar();
    } catch (err) {
      setEntregarPedido(null);
      mostrarToast(err.message, 'error');
    }
  }


  async function cancelarPedido(pedido) {
    try {
      await pedidosApi.cambiarEstado(pedido.id, 'cancelado');
      mostrarToast(`Pedido #${pedido.id.slice(0, 8)} cancelado.`, 'exito');
      await cargar();
    } catch (err) {
      mostrarToast(err.message, 'error');
    }
  }


  const claveDespacho = (p) => {
    if (!p.codigo_seguimiento) return 'sin_despacho'
    if (p.transportista === 'bluexpress') return 'en_despacho'
    return p.estado_seguimiento || 'en_despacho'
  };

  return (
    <>
      <div className="admin-page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0, color: 'var(--text-on-bg)' }}>Pedidos</h1>
        </div>
        <div className="admin-search">
          <Search
            size={15}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-on-bg)', pointerEvents: 'none' }}
          />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar pedido, cliente, código..."
            aria-label="Buscar pedidos"
            style={{
              width: '100%', padding: '9px 12px 9px 34px', borderRadius: 10,
              border: '1px solid var(--line)', background: '#ffff',
              color: 'var(--text)', fontSize: 13, boxSizing: 'border-box',
            }}
          />
        </div>
      </div>

      {error && !cargando && pedidos.length === 0 ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--red, #ef4444)', fontSize: 13 }}>
          <AlertTriangle size={16} />
          {error}
        </div>
      ) : !cargando && pedidos.length === 0 ? (
        <p style={{ color: 'var(--text-on-bg)' }}>No hay pedidos registrados.</p>
      ) : !cargando && pedidosFiltrados.length === 0 ? (
        <p style={{ color: 'var(--text-on-bg)' }}>No hay pedidos que coincidan con «{busqueda}»</p>
      ) : (
        <>
          <div className="admin-table-wrap" ref={tableRef}>
            <table className="admin-table admin-table--pedidos" style={{ textAlign: 'center' }}>
              <thead>
                <tr style={{ color: 'var(--text-on-bg)', textAlign: 'center', fontSize: 11, textTransform: 'uppercase' }}>
                  <th style={{ padding: '0 10px 12px' }}>Pedido</th>
                  <th style={{ padding: '0 10px 12px' }}>Fecha</th>
                  <th style={{ padding: '0 10px 12px' }}>Total</th>
                  <th style={{ padding: '0 10px 12px' }}>Detalle</th>
                  <th style={{ padding: '0 10px 12px' }}>Código seguimiento</th>
                  <th style={{ padding: '0 10px 12px' }}>Despacho</th>
                  <th style={{ padding: '0 10px 12px' }}>Retiro</th>
                  <th style={{ padding: '0 10px 12px' }}></th>
                </tr>
              </thead>
              <tbody>
                {cargando && pedidos.length === 0 ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={`sk-${i}`} style={{ borderTop: '1px solid var(--surface-3)' }}>
                      {Array.from({ length: 8 }).map((__, j) => (
                        <td key={j} style={{ padding: '13px 10px' }}>
                          <span className="db-skel" style={{ display: 'block', height: 12, borderRadius: 6, width: j === 3 || j === 7 ? 20 : `${45 + (j * 11) % 35}%`, margin: '0 auto' }} />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : pedidosPagina.map(p => {
                  const esRetiro = p.entrega === 'retiro'
                  const bloqueado = p.estado === 'entregado' || p.estado === 'cancelado'
                  const sinSync = esRetiro || p.transportista === 'bluexpress' || bloqueado
                  const sinCodigo = esRetiro || bloqueado
                  return (
                    <tr key={p.id} style={{ borderTop: '1px solid var(--surface-3)' }}>
                      <td style={{ padding: '13px 10px', fontFamily: 'var(--font-mono)', color: 'var(--text-on-bg)', fontSize: 11 }}>
                        {p.id.slice(0, 8)}
                      </td>
                      <td style={{ padding: '13px 10px', color: 'var(--text-on-bg)' }}>{fechaTexto(p.fecha)}</td>
                      <td style={{ padding: '13px 10px', fontFamily: 'var(--font-mono)', color: 'var(--text-on-bg)' }}>
                        ${p.total.toLocaleString('es-CL')}
                      </td>
                      <td style={{ padding: '13px 10px', color: 'var(--text-on-bg)' }}>
                        <span
                          style={{ cursor: 'pointer', display: 'inline-flex' }}
                          onClick={() => setDetalle(p)}
                          title="Ver detalle del pedido"
                        >
                          <Eye size={14} />
                        </span>
                      </td>
                      <td style={{ padding: '13px 10px' }}>
                        {p.codigo_seguimiento ? (
                          <span
                            onClick={() => !sinCodigo && setCodigoModal(p)}
                            title={esRetiro
                              ? 'Los retiros no tienen código de seguimiento'
                              : bloqueado
                                ? 'El pedido ya está cerrado'
                                : 'Editar código de seguimiento'}
                            style={{
                              fontFamily: 'var(--font-mono)',
                              color: 'var(--text-on-bg)',
                              cursor: sinCodigo ? 'not-allowed' : 'pointer',
                              opacity: sinCodigo ? 0.45 : 1,
                            }}
                          >
                            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-on-bg)' }}>{p.codigo_seguimiento}</span>
                            <span style={{ display: 'block', fontSize: 10, color: 'var(--text-on-bg)' }}>
                              {p.transportista === 'bluexpress' ? 'Bluexpress' : 'Starken'}
                            </span>
                          </span>
                        ) : (
                          <span
                            onClick={() => !sinCodigo && setCodigoModal(p)}
                            title={esRetiro
                              ? 'Los retiros no tienen código de seguimiento'
                              : bloqueado
                                ? 'El pedido ya está cerrado'
                                : 'Registrar código de seguimiento'}
                            aria-disabled={sinCodigo}
                            style={{
                              display: 'inline-flex',
                              cursor: sinCodigo ? 'not-allowed' : 'pointer',
                              opacity: sinCodigo ? 0.35 : 1
                            }}
                          >
                            <Pencil size={16} color={sinCodigo ? 'var(--text-on-bg)' : "var(--green)"} />
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '13px 10px', textAlign: 'center' }}>
                        {esRetiro ? null : (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                            {p.estado === 'entregado' || p.estado === 'cancelado' ? (
                              <ChipEstado pedido={p} />
                            ) : p.codigo_seguimiento && normalizarEstado(claveDespacho(p)) === 'en_ruta_de_entrega' ? (
                              <ChipEstado pedido={p} onClick={() => setEntregarPedido(p)} />
                            ) : p.codigo_seguimiento ? (
                              <>
                                <BadgeDespacho estado={claveDespacho(p)} />
                                <ChipEstado pedido={p} onClick={() => setEntregarPedido(p)} />
                              </>
                            ) : (
                              <BadgeDespacho estado={claveDespacho(p)} />
                            )}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '13px 10px', textAlign: 'center' }}>
                        {esRetiro ? (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                            {bloqueado ? (
                              <ChipEstado pedido={p} />
                            ) : p.estado === 'enviado' ? (
                              <>
                                <span style={{
                                  display: 'inline-block', padding: '4px 10px', borderRadius: 999, fontSize: 11,
                                  fontWeight: 600, whiteSpace: 'nowrap',
                                  background: 'rgba(59,130,246,.16)', color: '#1d4ed8',
                                }}>Listo para retirar
                                </span>
                                <ChipEstado pedido={p} onClick={() => setEntregarPedido(p)} />
                              </>
                            ) : (
                              <ChipEstado pedido={p} onClick={() => setListoPedido(p)} />
                            )}
                          </div>
                        ) : null}
                      </td>
                      <td style={{ padding: '13px 10px', textAlign: 'center' }}>
                        <span
                          style={{
                            cursor: sinSync ? 'not-allowed' : sincronizandoId === p.id ? 'wait' : 'pointer',
                            display: 'inline-flex',
                            opacity: sinSync ? 0.35 : 1
                          }}
                          onClick={() => !sinSync && !sincronizandoId && sincronizar(p)}
                          title={
                            esRetiro
                              ? 'No aplica para retiros'
                              : bloqueado
                                ? 'El pedido ya está cerrado'
                                : p.transportista === 'bluexpress'
                                  ? 'Sin consulta automática para Bluexpress'
                                  : 'Actualizar seguimiento'
                          }
                        >
                          <RefreshCw size={16} color={p.codigo_seguimiento && !sinSync ? 'var(--green)' : 'var(--text-on-bg)'} />
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {pedidosFiltrados.length > 0 && (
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
            –{Math.min(pagina * filasPorPagina, pedidosFiltrados.length)} de {pedidosFiltrados.length}
          </span>
        </div>
      )}

      {codigoModal && (
        <CodigoModal
          pedido={codigoModal}
          onConfirm={(codigo, transportista) => registrarCodigo(codigoModal, codigo, transportista)}
          onCancel={() => setCodigoModal(null)}
        />
      )}

      {entregarPedido && (
        <ConfirmModal
          titulo="Marcar como entregado"
          mensaje={entregarPedido.entrega === 'retiro'
            ? `¿Confirmas que el pedido #${entregarPedido.id.slice(0, 8)} (retiro en tienda) fue entregado al cliente?`
            : `¿Confirmas que el pedido #${entregarPedido.id.slice(0, 8)} (envío a domicilio) fue entregado al cliente?`}
          textoCancelar="Cancelar"
          textoConfirmar="Sí, entregado"
          textoCargando="Guardando…"
          confirmarPeligro={false}
          colorConfirmar="var(--green, #22c55e)"
          colorTextoConfirmar="#06210f"
          mostrarLogo={true}
          onConfirm={() => marcarEntregado(entregarPedido)}
          onCancel={() => setEntregarPedido(null)}
        />
      )}

      {listoPedido && (
        <ConfirmModal
          titulo="Marcar listo para retirar"
          mensaje={`¿Confirmas que el pedido #${listoPedido.id.slice(0, 8)} ya está listo para que el cliente lo retire en tienda?`}
          textoCancelar="Cancelar"
          textoConfirmar="Sí, está listo"
          textoCargando="Guardando…"
          confirmarPeligro={false}
          colorConfirmar="var(--green, #22c55e)"
          colorTextoConfirmar="#06210f"
          mostrarLogo={true}
          onConfirm={() => marcarListoRetiro(listoPedido)}
          onCancel={() => setListoPedido(null)}
        />
      )}

      {detalle && (
        <DetalleModal pedido={detalle} onClose={() => setDetalle(null)} onCancelar={cancelarPedido} />
      )}
    </>
  );
}