import { useCallback, useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { IconPlus, IconX } from "@tabler/icons-react";
import Layout from "../components/layout/Layout";
import EstadoOrden from "../components/ui/EstadoOrden";
import { useAuth } from "../context/AuthContext";
import { getOrdenes, getOrden, actualizarEstadoOrden } from "../services/api";
import { moneda, fechaCorta, fechaHora, hora } from "../utils/formato";
import "./Ordenes.css";

const ESTADOS = ["pendiente", "procesada", "cancelada"];
const ORIGENES = { erp: "ERP", storefront: "Tienda" };

export default function Ordenes() {
  const navigate = useNavigate();
  const location = useLocation();
  const { acceso } = useAuth();
  const puedeGestionar = acceso?.rol === "admin" || acceso?.rol === "ventas";

  const [ordenes, setOrdenes] = useState([]);
  const [buscar, setBuscar] = useState("");
  const [estado, setEstado] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [detalle, setDetalle] = useState(null);
  const [errorDetalle, setErrorDetalle] = useState(null);
  const [accionando, setAccionando] = useState(false);

  const [aviso, setAviso] = useState(null);

  const cargar = useCallback(() => {
    const params = {};
    if (buscar) params.buscar = buscar;
    if (estado) params.estado = estado;

    setCargando(true);
    getOrdenes(params)
      .then(setOrdenes)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, [buscar, estado]);

  useEffect(() => {
    const timeout = setTimeout(cargar, 300);
    return () => clearTimeout(timeout);
  }, [cargar]);

  async function cargarDetalle(id) {
    try {
      setDetalle(await getOrden(id));
    } catch (err) {
      setErrorDetalle(err.message);
    }
  }

  function abrirDetalle(id) {
    setDetalle({ id }); // abre el modal de inmediato, con "Cargando..."
    setErrorDetalle(null);
    setAviso(null);
    cargarDetalle(id);
  }

  // Al terminar el asistente, "Ver orden" llega aqui con el id de la orden recien creada
  useEffect(() => {
    const id = location.state?.abrir;
    if (id) {
      abrirDetalle(id);
      navigate(location.pathname, { replace: true, state: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function cambiarEstado(nuevo) {
    const mensajes = {
      procesada: "¿Procesar esta orden? Se descontará el inventario.",
      cancelada:
        detalle.estado === "procesada"
          ? "¿Cancelar esta orden? Las existencias regresarán al inventario."
          : "¿Cancelar esta orden?",
    };
    if (!window.confirm(mensajes[nuevo])) return;

    setAccionando(true);
    setErrorDetalle(null);
    try {
      const res = await actualizarEstadoOrden(detalle.id, nuevo);

      const avisos = [];
      if (res.reposiciones_canceladas?.length > 0) {
        avisos.push(
          `Se canceló la reposición automática de: ${res.reposiciones_canceladas.map((r) => r.producto_nombre).join(", ")}.`
        );
      }
      if (res.reposiciones_en_proceso?.length > 0) {
        avisos.push(
          `Hay un pedido a proveedor en proceso que ya no hace falta (${res.reposiciones_en_proceso
            .map((r) => r.producto_nombre)
            .join(", ")}). Revísalo en SCM.`
        );
      }
      setAviso(avisos.length > 0 ? avisos.join(" ") : null);

      await cargarDetalle(detalle.id);
      cargar();
    } catch (err) {
      setErrorDetalle(err.message);
    } finally {
      setAccionando(false);
    }
  }

  return (
    <Layout titulo="Órdenes">
      <div className="ordenes__toolbar">
        <input
          type="text"
          placeholder="Buscar por folio o cliente..."
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          className="ordenes__search"
        />
        <select value={estado} onChange={(e) => setEstado(e.target.value)} className="ordenes__filter">
          <option value="">Todos los estados</option>
          {ESTADOS.map((e) => (
            <option key={e} value={e}>{e}</option>
          ))}
        </select>
        {puedeGestionar && (
          <button className="ordenes__new-btn" onClick={() => navigate("/ordenes/nueva")}>
            <IconPlus size={15} stroke={2} /> Nueva orden
          </button>
        )}
      </div>

      {error && <p className="ordenes__error">Error: {error}</p>}

      {cargando ? (
        <p>Cargando...</p>
      ) : (
        <div className="table-scroll">
          <table className="ordenes__table">
            <thead>
              <tr>
                <th>Folio</th>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Unidades</th>
                <th>Total</th>
                <th>Origen</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {ordenes.map((o) => (
                <tr key={o.id} className="ordenes__row" onClick={() => abrirDetalle(o.id)}>
                  <td><span className="ordenes__folio">{o.folio_texto}</span></td>
                  <td>{fechaCorta(o.fecha)}</td>
                  <td>{o.cliente_nombre}</td>
                  <td>{o.unidades}</td>
                  <td>{moneda(o.total)}</td>
                  <td><span className={`ordenes__origen ordenes__origen--${o.origen}`}>{ORIGENES[o.origen]}</span></td>
                  <td><EstadoOrden estado={o.estado} /></td>
                </tr>
              ))}
              {ordenes.length === 0 && (
                <tr><td colSpan={7} className="ordenes__empty">No hay órdenes con esos filtros.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {detalle && (
        <div className="ordenes__modal-overlay" onClick={() => setDetalle(null)}>
          <div className="ordenes__modal" onClick={(e) => e.stopPropagation()}>
            <button className="ordenes__modal-close" onClick={() => setDetalle(null)} aria-label="Cerrar">
              <IconX size={18} />
            </button>
            {!detalle.items ? (
              errorDetalle ? <p className="ordenes__error">{errorDetalle}</p> : <p>Cargando...</p>
            ) : (
              <>
                <div className="ordenes__modal-head">
                  <h2>{detalle.folio_texto}</h2>
                  <EstadoOrden estado={detalle.estado} />
                </div>

                <dl className="ordenes__datos">
                  <div><dt>Cliente</dt><dd>{detalle.cliente_nombre}</dd></div>
                  <div><dt>Correo</dt><dd>{detalle.cliente_correo}</dd></div>
                  <div><dt>Fecha</dt><dd>{fechaHora(detalle.fecha)}</dd></div>
                  <div>
                    <dt>Origen</dt>
                    <dd>{ORIGENES[detalle.origen]}{detalle.usuario_nombre ? ` · ${detalle.usuario_nombre}` : ""}</dd>
                  </div>
                </dl>

                <div className="table-scroll">
                  <table className="ordenes__items">
                    <thead>
                      <tr><th>Producto</th><th>Cant.</th><th>Precio</th><th>Subtotal</th></tr>
                    </thead>
                    <tbody>
                      {detalle.items.map((i) => (
                        <tr key={i.producto_id}>
                          <td className="ordenes__producto">
                            {i.imagen_url ? (
                              <img src={i.imagen_url} alt="" className="ordenes__thumb" />
                            ) : (
                              <span className="ordenes__thumb ordenes__thumb--vacio" />
                            )}
                            {i.nombre}
                          </td>
                          <td>{i.cantidad}</td>
                          <td>{moneda(i.precio_unitario)}</td>
                          <td>{moneda(i.subtotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr><td colSpan={3}>Total</td><td>{moneda(detalle.total)}</td></tr>
                    </tfoot>
                  </table>
                </div>

                <h3 className="ordenes__subtitulo">Historial del proceso</h3>
                <ul className="ordenes__procesos">
                  {detalle.procesos.map((p, idx) => (
                    <li key={idx}>
                      <div>
                        <p className="ordenes__proceso-paso">{p.paso}</p>
                        {p.descripcion && <p className="ordenes__proceso-desc">{p.descripcion}</p>}
                      </div>
                      <time>{hora(p.fecha)}</time>
                    </li>
                  ))}
                </ul>
                
                {aviso && <p className="ordenes__aviso">{aviso}</p>}
                {errorDetalle && <p className="ordenes__error">{errorDetalle}</p>}

                {puedeGestionar && detalle.estado !== "cancelada" && (
                  <div className="ordenes__acciones">
                    {detalle.estado === "pendiente" && (
                      <button
                        className="ordenes__btn ordenes__btn--primary"
                        disabled={accionando}
                        onClick={() => cambiarEstado("procesada")}
                      >
                        {accionando ? "Procesando..." : "Procesar orden"}
                      </button>
                    )}
                    <button
                      className="ordenes__btn ordenes__btn--danger"
                      disabled={accionando}
                      onClick={() => cambiarEstado("cancelada")}
                    >
                      {detalle.estado === "procesada" ? "Cancelar y devolver stock" : "Cancelar orden"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}