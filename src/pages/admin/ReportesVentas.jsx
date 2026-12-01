import { useState, useEffect, useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { ventasApi } from '../../services/ventas.js';
import { useBloqueoScroll } from '../../hooks/useBloqueoScroll.js';
import { mediaPath } from '../../utils/media.js';

const COLOR_TEXTO = 'var(--text)';
const COLOR_APAGADO = 'var(--text-dim)';
const FONDO_TARJETA = 'rgba(255,255,255,.06)';
const LINEA = 'rgba(255,255,255,.18)';

function capitalizar(texto) {
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : '';
}

function formatearFecha(iso) {
  try {
    return capitalizar(new Date(iso).toLocaleDateString('es-CL', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    }));
  } catch {
    return '';
  }
}

function formatearHora(iso) {
  try {
    return new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function totalVenta(venta) {
  const items = venta.items || [];
  if (items.length) return items.reduce((s, i) => s + Number(i.cantidad) * Number(i.precio_unitario), 0);
  return Number(venta.total) || 0;
}

function normalizarReporte(r) {
  const ventas = r.ventas || [];
  const suma = (medio) => ventas
    .filter(v => (v.medio_pago || '').toLowerCase() === medio)
    .reduce((s, v) => s + totalVenta(v), 0);
  return {
    ...r,
    n_ventas: r.n_ventas ?? ventas.length,
    total_efectivo: r.total_efectivo ?? suma('efectivo'),
    total_tuu: r.total_tuu ?? suma('tuu'),
    total: r.total ?? ventas.reduce((s, v) => s + totalVenta(v), 0),
  };
}

function DetalleReporteModal({ detalle, cargandoDetalle, onClose }) {
  useBloqueoScroll();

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
          width: '100%', maxWidth: 560, boxShadow: '0 20px 60px rgba(0,0,0,.3)',
          maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <style>{`
          .rv-modal-scroll::-webkit-scrollbar { width: 6px; }
          .rv-modal-scroll::-webkit-scrollbar-track { background: transparent; margin: 8px 0; }
          .rv-modal-scroll::-webkit-scrollbar-thumb { background: var(--line); border-radius: 3px; }
          .rv-modal-scroll::-webkit-scrollbar-thumb:hover { background: var(--text-dim); }
          .rv-modal-scroll { scrollbar-gutter: stable; }
        `}</style>

        <div style={{
          flexShrink: 0, display: 'flex', flexDirection: 'column',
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
            {detalle.lugar}
          </h3>
          <p style={{ margin: 0, fontSize: 13, color: COLOR_APAGADO }}>{formatearFecha(detalle.fecha)}</p>
        </div>

        <div className="rv-modal-scroll" style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
          <div style={{ padding: '20px 24px 20px' }}>
            {cargandoDetalle ? (
              <p style={{ color: COLOR_TEXTO, fontSize: 13 }}>Cargando detalle…</p>
            ) : (
              <>
                {(detalle.ventas || []).length === 0 ? (
                  <p style={{ color: COLOR_TEXTO, fontSize: 13 }}>Este reporte no tiene ventas.</p>
                ) : (
                  detalle.ventas.map((venta, i) => (
                    <div key={venta.id || i} style={{ borderTop: i === 0 ? 'none' : `1px solid ${LINEA}`, padding: '14px 0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, marginBottom: 8 }}>
                        <span style={{ color: COLOR_TEXTO }}>
                          {formatearHora(venta.creado_en)} · {capitalizar(venta.medio_pago)}
                        </span>
                        <span style={{ fontFamily: 'var(--font-mono)', color: COLOR_TEXTO, fontWeight: 600 }}>
                          ${totalVenta(venta).toLocaleString('es-CL')}
                        </span>
                      </div>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                        <tbody>
                          {(venta.items || []).map((item) => (
                            <tr key={item.producto_id}>
                              <td style={{ padding: '2px 8px 2px 0', color: COLOR_TEXTO }}>{item.nombre}</td>
                              <td style={{ padding: '2px 8px', color: COLOR_APAGADO, textAlign: 'right' }}>
                                {item.cantidad} × ${Number(item.precio_unitario).toLocaleString('es-CL')}
                              </td>
                              <td style={{ padding: '2px 0 2px 8px', fontFamily: 'var(--font-mono)', color: COLOR_TEXTO, textAlign: 'right' }}>
                                ${Number(item.subtotal ?? item.cantidad * item.precio_unitario).toLocaleString('es-CL')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))
                )}

                <div style={{
                  borderTop: `1px solid ${LINEA}`, marginTop: 8, paddingTop: 14,
                  display: 'flex', justifyContent: 'flex-end', gap: 18, flexWrap: 'wrap', fontSize: 13,
                }}>
                  <span style={{ color: COLOR_TEXTO }}>
                    Efectivo <strong style={{ color: COLOR_TEXTO, fontFamily: 'var(--font-mono)' }}>${Number(detalle.total_efectivo || 0).toLocaleString('es-CL')}</strong>
                  </span>
                  <span style={{ color: COLOR_TEXTO }}>
                    TUU <strong style={{ color: COLOR_TEXTO, fontFamily: 'var(--font-mono)' }}>${Number(detalle.total_tuu || 0).toLocaleString('es-CL')}</strong>
                  </span>
                  <span style={{ color: COLOR_TEXTO }}>
                    Total <strong style={{ color: 'var(--green)', fontFamily: 'var(--font-mono)' }}>${Number(detalle.total || 0).toLocaleString('es-CL')}</strong>
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        <div style={{
          flexShrink: 0, padding: '14px 36px', background: 'var(--surface)',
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
      </div>
    </div>
  );
}

export default function ReporteVentas() {
  const [reportes, setReportes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [filasPorPagina, setFilasPorPagina] = useState(6);
  const tablaRef = useRef(null);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const res = await ventasApi.listarReportes();
        if (activo) setReportes(res.reportes || []);
      } catch (err) {
        if (activo) setMensaje({ tipo: 'error', texto: err.message });
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => { activo = false; };
  }, []);


  useEffect(() => {
    const calcularFilas = () => {
      const wrap = tablaRef.current;
      if (!wrap) return;

      const filaEjemplo = wrap.querySelector('tbody tr');
      const alturaFila = filaEjemplo ? filaEjemplo.getBoundingClientRect().height : 51;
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
  }, [cargando, reportes.length, mensaje]);

  const totalPaginas = Math.max(1, Math.ceil(reportes.length / filasPorPagina));

  useEffect(() => {
    if (pagina > totalPaginas) setPagina(totalPaginas);
  }, [totalPaginas, pagina]);

  const reportesPagina = useMemo(() => {
    const inicio = (pagina - 1) * filasPorPagina;
    return reportes.slice(inicio, inicio + filasPorPagina);
  }, [reportes, pagina, filasPorPagina]);

  async function abrirDetalle(reporte) {
    setCargandoDetalle(true);
    setMensaje(null);
    try {
      const res = await ventasApi.detalleReporte(reporte.id);
      setDetalle(normalizarReporte(res.reporte || res));
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message });
    } finally {
      setCargandoDetalle(false);
    }
  }

  return (
    <>
      <div className="admin-page-header">
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, color: 'var(--text-on-bg)' }}>Reporte de Ventas</h1>
      </div>

      {cargando ? (
        <p style={{ color: 'var(--text-on-bg)' }}>Cargando…</p>
      ) : (
        <>
          {mensaje && (
            <p style={{ color: mensaje.tipo === 'ok' ? 'var(--green, #22c55e)' : 'var(--red, #ef4444)', margin: '0 0 16px', fontSize: 13 }}>
              {mensaje.texto}
            </p>
          )}

          {reportes.length === 0 ? (
            <p style={{ color: 'var(--text-on-bg)' }}>Aún no hay reportes guardados.</p>
          ) : (
            <div className="admin-table-wrap" ref={tablaRef}>
            <table className="admin-table admin-table--reportes">
              <thead>
                <tr style={{ color: 'var(--text-on-bg)', textAlign: 'left', fontSize: 11, textTransform: 'uppercase' }}>
                  <th style={{ padding: '0 10px 12px' }}>Lugar</th>
                  <th style={{ padding: '0 10px 12px' }}>Fecha</th>
                  <th style={{ padding: '0 10px 12px' }}>Ventas</th>
                  <th style={{ padding: '0 10px 12px' }}>Efectivo</th>
                  <th style={{ padding: '0 10px 12px' }}>TUU</th>
                  <th style={{ padding: '0 10px 12px' }}>Total</th>
                  <th style={{ padding: '0 10px 12px', textAlign: 'center' }}>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {reportesPagina.map((r) => {
                  const n = normalizarReporte(r);
                  return (
                    <tr
                      key={r.id}
                      style={{ borderTop: '1px solid var(--surface-3)', cursor: 'pointer' }}
                      onClick={() => abrirDetalle(r)}
                    >
                      <td style={{ padding: '13px 10px', color: 'var(--text-on-bg)' }}>{r.lugar}</td>
                      <td style={{ padding: '13px 10px', color: 'var(--text-on-bg)' }}>{formatearFecha(r.fecha)}</td>
                      <td style={{ padding: '13px 10px', fontFamily: 'var(--font-mono)', color: 'var(--text-on-bg)' }}>{n.n_ventas}</td>
                      <td style={{ padding: '13px 10px', fontFamily: 'var(--font-mono)', color: 'var(--text-on-bg)' }}>
                        ${Number(n.total_efectivo || 0).toLocaleString('es-CL')}
                      </td>
                      <td style={{ padding: '13px 10px', fontFamily: 'var(--font-mono)', color: 'var(--text-on-bg)' }}>
                        ${Number(n.total_tuu || 0).toLocaleString('es-CL')}
                      </td>
                      <td style={{ padding: '13px 10px', fontFamily: 'var(--font-mono)', color: 'var(--green)' }}>
                        ${Number(n.total || 0).toLocaleString('es-CL')}
                      </td>
                      <td style={{ padding: '13px 10px', textAlign: 'center' }}>
                        <span
                          style={{ cursor: 'pointer', display: 'inline-flex', color: 'var(--text-on-bg)' }}
                          title="Ver detalle"
                          aria-label="Ver detalle"
                        >
                          <Eye size={16} />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          )}
        </>
      )}

      {!cargando && reportes.length > 0 && (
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
            –{Math.min(pagina * filasPorPagina, reportes.length)} de {reportes.length}
          </span>
        </div>
      )}

      {detalle && (
        <DetalleReporteModal
          detalle={detalle}
          cargandoDetalle={cargandoDetalle}
          onClose={() => setDetalle(null)}
        />
      )}
    </>
  );
}