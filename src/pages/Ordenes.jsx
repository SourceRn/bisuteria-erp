import { useCallback, useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { IconPlus, IconX } from "@tabler/icons-react";
import Layout from "../components/layout/Layout";
import EstadoOrden from "../components/ui/EstadoOrden";
import { useAuth } from "../context/AuthContext";
import { getOrdenes, getOrden, actualizarEstadoOrden } from "../services/api";
import { moneda, fechaCorta, fechaHora, hora } from "../utils/formato";
import "./Ordenes.css";

const ESTADOS = [
  { id: "pendiente", label: "Pendiente" },
  { id: "procesada", label: "Procesada" },
  { id: "en_envio", label: "En envío" },
  { id: "entregada", label: "Entregada" },
  { id: "cancelada", label: "Cancelada" },
];
const ORIGENES = { erp: "ERP", storefront: "Tienda" };
const METODOS = { tarjeta: "Tarjeta", paypal: "PayPal", transferencia: "Transferencia", monedero: "Monedero" };

// Las mismas reglas que aplica el servidor: ventas cobra y cancela, logistica mueve el envio, admin todo
function accionesDisponibles(estado, rol) {
  const ventas = rol === "admin" || rol === "ventas";
  const logistica = rol === "admin" || rol === "logistica";
  const acciones = [];

  if (estado === "pendiente" && ventas) acciones.push({ a: "procesada", texto: "Procesar orden", tipo: "primary" });
  if (estado === "procesada" && logistica) acciones.push({ a: "en_envio", texto: "Marcar en envío", tipo: "primary" });
  if (estado === "en_envio" && logistica) acciones.push({ a: "entregada", texto: "Marcar como entregada", tipo: "primary" });
  if (["pendiente", "procesada", "en_envio"].includes(estado) && ventas) {
    acciones.push({
      a: "cancelada",
      texto: estado === "pendiente" ? "Cancelar orden" : "Cancelar y reembolsar",
      tipo: "danger",
    });
  }
  return acciones;
}

function mensajeConfirmacion(accion, estadoActual) {
  if (accion === "procesada") return "¿Procesar esta orden? Se cobrará y se descontará el inventario.";
  if (accion === "en_envio") return "¿Marcar la orden como enviada?";
  if (accion === "entregada") return "¿Marcar la orden como entregada?";
  return estadoActual === "pendiente"
    ? "¿Cancelar esta orden?"
    : "¿Cancelar esta orden? Se devolverán las existencias y se reembolsará el pago.";
}

function armarAviso(res) {
  const avisos = [];
  if (res.reembolso) {
    const donde = res.reembolso.metodo === "monedero" ? " al monedero del cliente" : "";
    avisos.push(`Se reembolsaron ${moneda(res.reembolso.monto)}${donde}.`);
  }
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
  return avisos.length > 0 ? avisos.join(" ") : null;
}

export default function Ordenes() {
  const navigate = useNavigate();
  const location = useLocation();
  const { acceso } = useAuth();
  const rol = acceso?.rol;
  const puedeCrear = rol === "admin" || rol === "ventas";

  const [ordenes, setOrdenes] = useState([]);
  const [buscar, setBuscar] = useState("");
  const [estado, setEstado] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [detalle, setDetalle] = useState(null);
  const [errorDetalle, setErrorDetalle] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [accionando, setAccionando] = useState(false);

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
    if (!window.confirm(mensajeConfirmacion(nuevo, detalle.estado))) return;

    setAccionando(true);
    setErrorDetalle(null);
    setAviso(null);
    try {
      const res = await actualizarEstadoOrden(detalle.id, nuevo);
      setAviso(armarAviso(res));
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
            <option key={e.id} value={e.id}>{e.label}</option>
          ))}
        </select>
        {puedeCrear && (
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
                <th>Pago</th>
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
                  <td>{o.metodo_pago ? METODOS[o.metodo_pago] : "—"}</td>
                  <td><span className={`ordenes__origen ordenes__origen--${o.origen}`}>{ORIGENES[o.origen]}</span></td>
                  <td><EstadoOrden estado={o.estado} /></td>
                </tr>
              ))}
              {ordenes.length === 0 && (
                <tr><td colSpan={8} className="ordenes__empty">No hay órdenes con esos filtros.</td></tr>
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
                            <div>
                              {i.nombre}
                              {i.descuento > 0 && i.promocion_nombre && (
                                <p className="ordenes__promo">{i.promocion_nombre}</p>
                              )}
                            </div>
                          </td>
                          <td>{i.cantidad}</td>
                          <td>{moneda(i.precio_unitario)}</td>
                          <td>{moneda(i.subtotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="ordenes__desglose">
                  <div><span>Subtotal</span><span>{moneda(detalle.subtotal)}</span></div>
                  {detalle.descuento > 0 && (
                    <div className="is-descuento"><span>Descuento</span><span>−{moneda(detalle.descuento)}</span></div>
                  )}
                  {(detalle.impuestos_detalle || []).map((t) => (
                    <div key={t.id || t.nombre}><span>{t.nombre} ({t.tasa}%)</span><span>{moneda(t.monto)}</span></div>
                  ))}
                  <div className="ordenes__desglose-total"><span>Total</span><span>{moneda(detalle.total)}</span></div>
                </div>

                <div className="ordenes__dos">
                  <div>
                    <h3 className="ordenes__subtitulo">Pago</h3>
                    {detalle.pago ? (
                      <>
                        <p>{METODOS[detalle.pago.metodo]} · {moneda(detalle.pago.monto)}</p>
                        <p className="ordenes__nota">
                          Ref. {detalle.pago.referencia}
                          {detalle.pago.estado === "reembolsado" ? " · reembolsado" : ""}
                        </p>
                      </>
                    ) : (
                      <p className="ordenes__nota">Sin pago registrado</p>
                    )}
                  </div>
                  <div>
                    <h3 className="ordenes__subtitulo">Entrega</h3>
                    {detalle.direccion_envio ? (
                      <>
                        <p>{detalle.direccion_envio.nombre}</p>
                        <p className="ordenes__nota">{detalle.direccion_envio.direccion}</p>
                      </>
                    ) : (
                      <p className="ordenes__nota">Sin dirección registrada</p>
                    )}
                  </div>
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

                {accionesDisponibles(detalle.estado, rol).length > 0 && (
                  <div className="ordenes__acciones">
                    {accionesDisponibles(detalle.estado, rol).map((a) => (
                      <button
                        key={a.a}
                        className={`ordenes__btn ordenes__btn--${a.tipo === "danger" ? "danger" : "primary"}`}
                        disabled={accionando}
                        onClick={() => cambiarEstado(a.a)}
                      >
                        {accionando ? "Procesando..." : a.texto}
                      </button>
                    ))}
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