import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { pedidosApi } from '../services/orders.js';
import { useToast } from '../context/ToastContext.jsx';
import { useProductos } from '../context/ProductContext.jsx';
import { mediaPath } from '../utils/media.js';
import { useBloqueoScroll } from '../hooks/useBloqueoScroll.js';


const MAX_COMENTARIO = 300;
const CARACTERES_NO_PERMITIDOS = /[^\p{L}\p{N}\s.,;:!?¡¿()'"-]/gu;

function sanitizarComentario(valor){
  return String(valor ?? '')
  .normalize('NFC')
  .replace(CARACTERES_NO_PERMITIDOS, '')
  .replace(/[ \t]{2,}/g, ' ')
  .replace(/\n{3,}/g, '\n\n')
  .slice(0, MAX_COMENTARIO)
}

function productosUnicos(items) {
  const vistos = new Set();
  return (items || []).filter((item) => {
    if (!item.producto_id || vistos.has(item.producto_id)) return false;
    vistos.add(item.producto_id);
    return true;
  });
}

export default function ResenaModal({ pedido, onClose }) {
  const mostrarToast = useToast();
  const { recargar } = useProductos();
  useBloqueoScroll();
  const productos = productosUnicos(pedido.items);
  const [estrellas, setEstrellas] = useState({});
  const [yaResenados, setYaResenados] = useState({}); 
  const [comentarios, setComentarios] = useState({});
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const data = await pedidosApi.resenas(pedido.id);
        if (!vivo) return;
        const marcados = {};
        const cargados = {};
        const textos = {};
        (data.resenas || []).forEach((r) => {
          marcados[r.producto_id] = Number(r.estrellas);
          cargados[r.producto_id] = Number(r.estrellas);
          textos[r.producto_id] = r.comentario ?? '';
        });
        setYaResenados(marcados);
        setEstrellas(cargados);
        setComentarios(textos);
      } catch (err) {
        if (vivo) setError(err.message);
      } finally {
        if (vivo) setCargando(false);
      }
    })();
    return () => { vivo = false; };
  }, [pedido.id]);

  async function enviar() {
    const pendientes = productos.filter(
      (item) => yaResenados[item.producto_id] === undefined && (estrellas[item.producto_id] || 0) > 0
    );
    if (pendientes.length === 0) return;

    setEnviando(true);
    setError(null);
    let fallidos = 0;
    let ultimoError = null;
    for (const item of pendientes) {
      const texto = sanitizarComentario(comentarios[item.producto_id]).trim();
      try {
        await pedidosApi.resenar(pedido.id, item.producto_id, estrellas[item.producto_id], texto || null);
      } catch (err) {
        fallidos += 1;
        ultimoError = err.message;
      }
    }
    setEnviando(false);

    if (fallidos === 0) {
      mostrarToast(`¡Gracias! Enviaste ${pendientes.length} valoración${pendientes.length === 1 ? '' : 'es'}.`);
      recargar();
      onClose();
    } else {
      const exitosos = pendientes.length - fallidos;
      setError(ultimoError || 'No se pudieron enviar todas las valoraciones.');
      if (exitosos > 0) {
        mostrarToast(`${exitosos} de ${pendientes.length} valoraciones enviadas.`, 'error');
        recargar(); 
        try {
          const data = await pedidosApi.resenas(pedido.id);
          const marcados = {};
          const textos = {};
          (data.resenas || []).forEach((r) => {
            marcados[r.producto_id] = Number(r.estrellas);
            textos[r.producto_id] = r.comentario ?? '';
          });
          setYaResenados(marcados);
          setEstrellas((prev) => ({ ...marcados, ...prev }));
          setComentarios((prev) => ({ ...prev, ...textos }));
        } catch {
        }
      }
    }
  }

  const hayPendientes = productos.some(
    (item) => yaResenados[item.producto_id] === undefined && (estrellas[item.producto_id] || 0) > 0
  );


  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.58)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        backdropFilter: 'blur(5px)',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--surface)',
          borderRadius: 22,
          padding: '30px 28px',
          width: '100%',
          maxWidth: 760,
          boxShadow: '0 24px 70px rgba(0,0,0,.45)',
          textAlign: 'left',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxSizing: 'border-box',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mascota */}
        <img
          src={mediaPath('statsApolo.webp')}
          alt="Valorar productos"
          loading="lazy"
          decoding="async"
          width="512"
          height="512"
          style={{
            display: 'block',
            height: 112,
            width: 'auto',
            objectFit: 'contain',
            margin: '0 auto 12px',
          }}
        />

        {/* Título */}
        <h3
          style={{
            margin: '0 0 18px',
            fontSize: 25,
            fontWeight: 750,
            color: '#F5F8FF',
            textAlign: 'center',
          }}
        >
          Valorar Nuestro producto
        </h3>

        {/* Descripción */}
        <p
          style={{
            margin: '0 0 24px',
            fontSize: 14,
            lineHeight: 1.6,
            color: '#B9D0EF',
            textAlign: 'center',
          }}
        >
          ¿Quedaste conforme con nuestros productos?
          Agradeceríamos mucho si pudieras valorar nuestros
          productos. Elige cuántas estrellas quieres darle
          a cada producto de tu pedido.
        </p>

        {/* Error */}
        {error && (
          <p
            style={{
              color: '#ff8585',
              fontSize: 13,
              margin: '0 0 16px',
              textAlign: 'center',
            }}
          >
            {error}
          </p>
        )}

        {/* Productos */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 22,
            marginBottom: 26,
          }}
        >
          {productos.map((item, idx) => {
            const bloqueado =
              yaResenados[item.producto_id] !== undefined;

            const valor = estrellas[item.producto_id] || 0;

            return (
              <div
                key={item.producto_id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  opacity: bloqueado ? 0.65 : 1,
                }}
              >
                {/* Calificación */}
                <div
                  style={{
                    padding: '18px 20px',
                    borderRadius: 18,
                    border: '2px solid #426FAF',
                    background: 'rgba(255,255,255,0.045)',
                  }}
                >
                  {/* Nombre del producto */}
                  <div
                    style={{
                      fontSize: 13,
                      color: '#F5A04A',
                      marginBottom: 13,
                      fontWeight: 600,
                    }}
                  >
                    {cargando ? (
                      <span
                        className="db-skel"
                        style={{
                          display: 'block',
                          height: 14,
                          borderRadius: 7,
                          width: '45%',
                        }}
                      />
                    ) : (
                      <>
                        {item.nombre || 'Producto'}
                        {item.color && (
                          <span style={{ color: '#D2E3F8' }}>
                            {' · '}{item.color}
                          </span>
                        )}

                        {bloqueado && (
                          <span
                            style={{
                              display: 'block',
                              fontSize: 11,
                              color: '#AFC5E2',
                              marginTop: 4,
                            }}
                          >
                            Ya valorado
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 12,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        color: '#F5F8FF',
                        fontSize: 19,
                        fontWeight: 650,
                      }}
                    >
                      <Star
                        size={35}
                        fill="#FA8A22"
                        color="#FA8A22"
                      />
                      Tu calificación:
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                      }}
                    >
                      {Array.from({ length: 5 }).map((_, i) => {
                        const n = i + 1;

                        return (
                          <button
                            key={n}
                            type="button"
                            disabled={
                              cargando || bloqueado || enviando
                            }
                            onClick={() =>
                              setEstrellas((prev) => ({
                                ...prev,
                                [item.producto_id]: n,
                              }))
                            }
                            title={
                              bloqueado
                                ? 'Producto ya valorado'
                                : `${n} estrella${n === 1 ? '' : 's'}`
                            }
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 2,
                              cursor:
                                cargando || bloqueado || enviando
                                  ? 'not-allowed'
                                  : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                            }}
                          >
                            <Star
                              size={34}
                              strokeWidth={2.2}
                              fill={
                                i < valor ? '#FA8A22' : 'none'
                              }
                              color={
                                i < valor ? '#FA8A22' : '#C6D8EF'
                              }
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Reseña */}
                <div
                  style={{
                    padding: '16px 17px 12px',
                    borderRadius: 18,
                    border: '2px solid #426FAF',
                    background: 'rgba(255,255,255,0.025)',
                  }}
                >
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      color: '#F5F8FF',
                      fontSize: 16,
                      fontWeight: 600,
                      marginBottom: 12,
                    }}
                  >                  
                    <span style={{ color: '#FA8A22', fontSize: 23 }}>
                      ✎
                    </span>
                    Escribe tu reseña (opcional)
                  </label>

                  <textarea
                    className="rm-ta"
                    value={comentarios[item.producto_id] ?? ''}
                    onChange={(e) =>
                      setComentarios((prev) => ({
                        ...prev,
                        [item.producto_id]: sanitizarComentario(
                          e.target.value
                        ),
                      }))
                    }
                    placeholder="Comparte tu experiencia con nosotros..."
                    maxLength={MAX_COMENTARIO}
                    disabled={
                      cargando ||
                      enviando ||
                      !!yaResenados[item.producto_id]
                    }
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      textAlign: 'left',
                      border: '2px solid #426FAF',
                      background: 'rgba(112,153,202,0.17)',
                      color: '#F5F8FF',
                      borderRadius: 13,
                      padding: '17px 19px',
                      fontFamily: 'inherit',
                      fontSize: 15,
                      lineHeight: 1.5,
                      resize: 'vertical',
                      minHeight: 105,
                      outline: 'none',
                      opacity:
                        enviando || bloqueado ? 0.6 : 1,
                    }}
                  />

                  <div
                    style={{
                      textAlign: 'right',
                      fontSize: 11,
                      color: '#AFC5E2',
                      marginTop: 5,
                    }}
                  >
                    {(comentarios[item.producto_id] ?? '').length}
                    /{MAX_COMENTARIO}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Botones originales */}
        <div
          style={{
            display: 'flex',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <button
            onClick={onClose}
            style={{
              flex: 1,
              minWidth: 120,
              padding: '13px 10px',
              borderRadius: 11,
              border: '1px solid var(--line)',
              backgroundColor: 'var(--accent)',
              color: 'var(--text)',
              fontSize: 14,
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Cerrar
          </button>

          <button
            onClick={enviar}
            disabled={cargando || enviando || !hayPendientes}
            style={{
              flex: 1,
              minWidth: 120,
              padding: '13px 10px',
              borderRadius: 11,
              border: 'none',
              backgroundColor: 'var(--green, #16bd10)',
              color: '#ffffff',
              fontSize: 14,
              fontWeight: 600,
              cursor:
                cargando || enviando || !hayPendientes
                  ? 'not-allowed'
                  : 'pointer',
              opacity:
                cargando || enviando || !hayPendientes ? 0.6 : 1,
            }}
          >
            {enviando ? 'Enviando…' : 'Enviar valoración'}
          </button>
        </div>
      </div>
    </div>
  );
}
