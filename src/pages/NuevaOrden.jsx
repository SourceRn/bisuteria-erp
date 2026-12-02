import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  IconCheck,
  IconCircleCheck,
  IconExternalLink,
  IconLoader2,
  IconMinus,
  IconPlus,
} from "@tabler/icons-react";
import Layout from "../components/layout/Layout";
import SinAcceso from "./SinAcceso";
import { useAuth } from "../context/AuthContext";
import { cotizarOrden, getClientes, getProductos, procesarOrden } from "../services/api";
import { CATALOGO_MODULOS } from "../config/modulos";
import { moneda, fechaHora } from "../utils/formato";
import "./NuevaOrden.css";

// Mismos pasos que registra el backend en la bitacora de la orden
const PASOS_PROCESO = [
  "Creando orden",
  "Validando stock",
  "Actualizando inventario y registrando movimientos",
  "Guardando historial",
  "Finalizando operación",
];

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Sin monedero a proposito: es dinero del cliente y solo el puede gastarlo, desde su sesion en la tienda
const METODOS_PAGO = [
  { id: "tarjeta", label: "Tarjeta de crédito / débito" },
  { id: "paypal", label: "PayPal" },
  { id: "transferencia", label: "Transferencia bancaria" },
];

const ETIQUETA_PAGO = { tarjeta: "Tarjeta", paypal: "PayPal", transferencia: "Transferencia bancaria" };

function Stepper({ actual }) {
  const pasos = ["Cliente", "Productos", "Confirmar"];
  return (
    <ol className="stepper">
      {pasos.map((nombre, i) => {
        const n = i + 1;
        const estado = n < actual ? "hecho" : n === actual ? "actual" : "pendiente";
        return (
          <li key={nombre} className={`stepper__item stepper__item--${estado}`}>
            <span className="stepper__dot">
              {estado === "hecho" ? <IconCheck size={14} stroke={2.5} /> : n}
            </span>
            <span className="stepper__label">{nombre}</span>
          </li>
        );
      })}
    </ol>
  );
}

// Solo ventas y administrador crean ordenes (igual que el backend)
export default function NuevaOrden() {
  const { acceso } = useAuth();
  const puede = acceso?.rol === "admin" || acceso?.rol === "ventas";
  if (!puede) return <SinAcceso />;
  return <AsistenteOrden />;
}

function AsistenteOrden() {
  const navigate = useNavigate();
  const activo = useRef(true);

  const [fase, setFase] = useState("armando"); // armando | procesando | exito
  const [paso, setPaso] = useState(1);

  const [buscarCliente, setBuscarCliente] = useState("");
  const [clientes, setClientes] = useState([]);
  const [cliente, setCliente] = useState(null);

  const [productos, setProductos] = useState([]);
  const [buscarProducto, setBuscarProducto] = useState("");
  const [cantidades, setCantidades] = useState({}); // producto_id -> cantidad

  const [error, setError] = useState(null);
  const [errorCarga, setErrorCarga] = useState(null);
  const [pasosVisibles, setPasosVisibles] = useState(0);
  const [resultado, setResultado] = useState(null);

  const [metodo, setMetodo] = useState("tarjeta");
  const [direccion, setDireccion] = useState("");
  const [cotizacion, setCotizacion] = useState(null);

  // Evita actualizar estado si el usuario sale mientras se anima el procesamiento
  useEffect(() => {
    activo.current = true;
    return () => {
      activo.current = false;
    };
  }, []);

  const cargarClientes = useCallback(() => {
    const params = { estado: "activo" };
    if (buscarCliente) params.buscar = buscarCliente;
    getClientes(params)
      .then(setClientes)
      .catch((err) => setErrorCarga(err.message));
  }, [buscarCliente]);

  useEffect(() => {
    const timeout = setTimeout(cargarClientes, 300);
    return () => clearTimeout(timeout);
  }, [cargarClientes]);

  // Al volver de crear un cliente en el CRM (otra pestaña), se refresca la lista
  useEffect(() => {
    window.addEventListener("focus", cargarClientes);
    return () => window.removeEventListener("focus", cargarClientes);
  }, [cargarClientes]);

  const cargarProductos = useCallback(() => {
    getProductos()
      .then((data) => setProductos(data.map((p) => ({ ...p, precio: Number(p.precio_venta) }))))
      .catch((err) => setErrorCarga(err.message));
  }, []);

  useEffect(() => {
    cargarProductos();
  }, [cargarProductos]);

  const productosFiltrados = productos.filter((p) =>
    p.nombre.toLowerCase().includes(buscarProducto.trim().toLowerCase())
  );

  const lineas = useMemo(
    () =>
      productos
        .filter((p) => cantidades[p.id] > 0)
        .map((p) => ({ producto: p, cantidad: cantidades[p.id], subtotal: p.precio * cantidades[p.id] })),
    [productos, cantidades]
  );
  const total = lineas.reduce((acc, l) => acc + l.subtotal, 0);
  const unidades = lineas.reduce((acc, l) => acc + l.cantidad, 0);

    // Al llegar al resumen, el servidor calcula promociones, IVA y total
  useEffect(() => {
    if (fase !== "armando" || paso !== 3) return;
    let vigente = true;
    setCotizacion(null);

    cotizarOrden(lineas.map((l) => ({ producto_id: l.producto.id, cantidad: l.cantidad })))
      .then((c) => vigente && setCotizacion(c))
      .catch((err) => vigente && setError(err.message));

    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, fase]);

  function cambiarCantidad(producto, valor) {
    const n = Math.min(Math.max(parseInt(valor, 10) || 0, 0), producto.stock_actual);
    setCantidades((prev) => {
      const siguiente = { ...prev };
      if (n > 0) siguiente[producto.id] = n;
      else delete siguiente[producto.id];
      return siguiente;
    });
  }

  async function confirmar() {
    setError(null);
    setFase("procesando");
    setPasosVisibles(0);

    try {
      const items = lineas.map((l) => ({ producto_id: l.producto.id, cantidad: l.cantidad }));
      const res = await procesarOrden({
        cliente_id: cliente.id,
        items,
        metodo_pago: metodo,
        ...(direccion.trim()
          ? { direccion_envio: { nombre: cliente.nombre, direccion: direccion.trim(), telefono: cliente.telefono || "" } }
          : {}),
      });

      // Se revelan los pasos REALES que registro el backend, uno por uno
      for (let i = 1; i <= res.pasos.length; i++) {
        await esperar(280);
        if (!activo.current) return;
        setPasosVisibles(i);
      }
      await esperar(400);
      if (!activo.current) return;

      setResultado(res);
      setFase("exito");
    } catch (err) {
      if (!activo.current) return;
      setError(err.message);
      setFase("armando");
      setPaso(3);
      cargarProductos(); // el stock pudo haber cambiado
    }
  }

  function reiniciar() {
    setFase("armando");
    setPaso(1);
    setCliente(null);
    setCantidades({});
    setCotizacion(null);
    setMetodo("tarjeta");
    setDireccion("");
    setResultado(null);
    setPasosVisibles(0);
    setError(null);
    cargarProductos();
  }

  /* ---------- Fase: procesando ---------- */
  if (fase === "procesando") {
    const porcentaje = Math.max(10, Math.round((pasosVisibles / PASOS_PROCESO.length) * 100));
    return (
      <Layout titulo="Nueva orden">
        <div className="nueva__estado">
          <IconLoader2 size={44} stroke={1.6} className="nueva__spinner" />
          <h2>Procesando orden...</h2>

          <div className="nueva__progreso">
            <div className="nueva__progreso-barra" style={{ width: `${porcentaje}%` }} />
          </div>
          <p className="nueva__progreso-texto">{porcentaje}%</p>

          <ul className="nueva__pasos">
            {PASOS_PROCESO.map((nombre, i) => {
              const hecho = i < pasosVisibles;
              const enCurso = i === pasosVisibles;
              return (
                <li key={nombre} className={hecho ? "is-hecho" : enCurso ? "is-curso" : ""}>
                  {hecho ? (
                    <IconCircleCheck size={20} stroke={1.8} />
                  ) : enCurso ? (
                    <IconLoader2 size={20} stroke={1.8} className="nueva__spinner" />
                  ) : (
                    <span className="nueva__punto" />
                  )}
                  {nombre}
                </li>
              );
            })}
          </ul>
        </div>
      </Layout>
    );
  }

  /* ---------- Fase: exito ---------- */
  if (fase === "exito" && resultado) {
    const { orden, pago, reposiciones_generadas: reposiciones } = resultado;
    return (
      <Layout titulo="Nueva orden">
        <div className="nueva__estado">
          <span className="nueva__check">
            <IconCheck size={34} stroke={2.5} />
          </span>
          <h2>¡Orden registrada con éxito!</h2>

          <dl className="nueva__resumen-orden">
            <div><dt>Folio</dt><dd>{orden.folio_texto}</dd></div>
            <div><dt>Cliente</dt><dd>{cliente.nombre}</dd></div>
            <div><dt>Total</dt><dd>{moneda(orden.total)}</dd></div>
            <div>
              <dt>Pago</dt>
              <dd>
                {ETIQUETA_PAGO[orden.metodo_pago] || "—"}
                {pago?.referencia ? ` · ${pago.referencia}` : ""}
              </dd>
            </div>
            <div><dt>Fecha</dt><dd>{fechaHora(orden.fecha)}</dd></div>
          </dl>

          {reposiciones.length > 0 && (
            <p className="nueva__aviso">
              Se generó reposición automática (PUSH) para:{" "}
              {reposiciones.map((r) => `${r.producto_nombre} (${r.cantidad} uds)`).join(", ")}.
            </p>
          )}

          <div className="nueva__acciones nueva__acciones--centro">
            <button className="nueva__btn nueva__btn--gold" onClick={() => navigate("/ordenes", { state: { abrir: orden.id } })}>
              Ver orden
            </button>
            <button className="nueva__btn nueva__btn--ghost" onClick={() => navigate("/ordenes")}>
              Ir a órdenes
            </button>
            <button className="nueva__btn nueva__btn--ghost" onClick={reiniciar}>
              Nueva orden
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  /* ---------- Fase: armando (asistente de 3 pasos) ---------- */
  return (
    <Layout titulo="Nueva orden">
      <Stepper actual={paso} />

      {errorCarga && <p className="nueva__error">No se pudieron cargar los datos: {errorCarga}</p>}

      {/* Paso 1: cliente (viene del CRM) */}
      {paso === 1 && (
        <section className="nueva__panel">
          <h2 className="nueva__titulo">Selecciona el cliente</h2>

          <div className="nueva__toolbar">
            <input
              type="text"
              placeholder="Buscar cliente por nombre o correo..."
              value={buscarCliente}
              onChange={(e) => setBuscarCliente(e.target.value)}
              className="nueva__search"
            />
            <a
              className="nueva__enlace"
              href={CATALOGO_MODULOS.clientes.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <IconPlus size={14} stroke={2} /> Nuevo cliente (CRM) <IconExternalLink size={13} stroke={1.8} />
            </a>
          </div>

          {cliente && (
            <div className="nueva__seleccionado">
              <p className="nueva__etiqueta">Cliente seleccionado</p>
              <p className="nueva__seleccionado-nombre">{cliente.nombre}</p>
              <p className="nueva__seleccionado-dato">
                {[cliente.empresa, cliente.correo, cliente.telefono].filter(Boolean).join(" · ")}
              </p>
            </div>
          )}

          <ul className="nueva__lista">
            {clientes.map((c) => (
              <li key={c.id}>
                <button
                  className={`nueva__opcion ${cliente?.id === c.id ? "is-activa" : ""}`}
                  onClick={() => setCliente(c)}
                >
                  <span className="nueva__opcion-nombre">{c.nombre}</span>
                  <span className="nueva__opcion-dato">{c.correo}</span>
                </button>
              </li>
            ))}
            {clientes.length === 0 && <li className="nueva__vacio">No hay clientes activos con esa búsqueda.</li>}
          </ul>

          <div className="nueva__acciones">
            <button className="nueva__btn nueva__btn--ghost" onClick={() => navigate("/ordenes")}>
              Cancelar
            </button>
            <button className="nueva__btn nueva__btn--primary" disabled={!cliente} onClick={() => setPaso(2)}>
              Siguiente
            </button>
          </div>
        </section>
      )}

      {/* Paso 2: productos (vienen del SCM) */}
      {paso === 2 && (
        <section className="nueva__panel">
          <h2 className="nueva__titulo">Agrega productos</h2>

          <div className="nueva__toolbar">
            <input
              type="text"
              placeholder="Buscar producto..."
              value={buscarProducto}
              onChange={(e) => setBuscarProducto(e.target.value)}
              className="nueva__search"
            />
          </div>

          <div className="table-scroll">
            <table className="nueva__tabla">
              <thead>
                <tr><th>Producto</th><th>Stock</th><th>Precio</th><th>Cantidad</th></tr>
              </thead>
              <tbody>
                {productosFiltrados.map((p) => {
                  const cant = cantidades[p.id] || 0;
                  const agotado = p.stock_actual <= 0;
                  const sinPrecio = p.precio <= 0;
                  const bloqueado = agotado || sinPrecio;
                  return (
                    <tr key={p.id} className={cant > 0 ? "is-elegido" : ""}>
                      <td className="nueva__producto">
                        {p.imagen_url ? (
                          <img src={p.imagen_url} alt="" className="nueva__thumb" />
                        ) : (
                          <span className="nueva__thumb nueva__thumb--vacio" />
                        )}
                        {p.nombre}
                      </td>
                      <td>{p.stock_actual}</td>
                      <td>{sinPrecio ? "Sin precio" : moneda(p.precio)}</td>
                      <td>
                        {bloqueado ? (
                          <span className="nueva__bloqueado">{agotado ? "Agotado" : "No disponible"}</span>
                        ) : (
                          <div className="nueva__qty">
                            <button type="button" onClick={() => cambiarCantidad(p, cant - 1)} disabled={cant <= 0} aria-label="Quitar uno">
                              <IconMinus size={13} />
                            </button>
                            <input
                              type="number"
                              min="0"
                              max={p.stock_actual}
                              value={cant}
                              onChange={(e) => cambiarCantidad(p, e.target.value)}
                              aria-label={`Cantidad de ${p.nombre}`}
                            />
                            <button type="button" onClick={() => cambiarCantidad(p, cant + 1)} disabled={cant >= p.stock_actual} aria-label="Agregar uno">
                              <IconPlus size={13} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {productosFiltrados.length === 0 && (
                  <tr><td colSpan={4} className="nueva__vacio">No hay productos con esa búsqueda.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <p className="nueva__total-barra">
            {unidades} unidad(es) · Total: <strong>{moneda(total)}</strong>
          </p>

          <div className="nueva__acciones">
            <button className="nueva__btn nueva__btn--ghost" onClick={() => setPaso(1)}>
              Anterior
            </button>
            <button className="nueva__btn nueva__btn--primary" disabled={lineas.length === 0} onClick={() => setPaso(3)}>
              Siguiente
            </button>
          </div>
        </section>
      )}

      {/* Paso 3: resumen y confirmacion */}
            {/* Paso 3: resumen y confirmacion */}
      {paso === 3 && (
        <section className="nueva__panel">
          <h2 className="nueva__titulo">Resumen de la orden</h2>

          {error && (
            <p className="nueva__error">No se pudo completar la orden: {error}. Ajusta los datos e inténtalo de nuevo.</p>
          )}

          <p className="nueva__cliente-linea">
            Cliente: <strong>{cliente.nombre}</strong>
          </p>

          {!cotizacion ? (
            !error && <p className="nueva__nota">Calculando total...</p>
          ) : (
            <>
              <div className="table-scroll">
                <table className="nueva__tabla">
                  <thead>
                    <tr><th>Producto</th><th>Cant.</th><th>Precio</th><th>Subtotal</th></tr>
                  </thead>
                  <tbody>
                    {cotizacion.lineas.map((l) => (
                      <tr key={l.producto_id}>
                        <td>
                          {l.nombre}
                          {l.promocion && <p className="nueva__promo">{l.promocion.nombre}</p>}
                        </td>
                        <td>{l.cantidad}</td>
                        <td>{moneda(l.precio_unitario)}</td>
                        <td>{moneda(l.subtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="nueva__desglose">
                <div><span>Subtotal</span><span>{moneda(cotizacion.subtotal)}</span></div>
                {cotizacion.descuento > 0 && (
                  <div className="is-descuento"><span>Descuento</span><span>−{moneda(cotizacion.descuento)}</span></div>
                )}
                {cotizacion.impuestos.map((i) => (
                  <div key={i.id}><span>{i.nombre} ({i.tasa}%)</span><span>{moneda(i.monto)}</span></div>
                ))}
                <div className="nueva__desglose-total"><span>Total</span><span>{moneda(cotizacion.total)}</span></div>
              </div>
            </>
          )}

          <div className="nueva__campos">
            <label>
              Dirección de entrega (opcional)
              <input
                type="text"
                placeholder="Calle, número, colonia, ciudad"
                maxLength={200}
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
              />
            </label>

            <div>
              <p className="nueva__etiqueta">Método de pago</p>
              <div className="nueva__pagos">
                {METODOS_PAGO.map((m) => (
                  <label key={m.id} className={`nueva__pago ${metodo === m.id ? "is-activa" : ""}`}>
                    <input type="radio" name="metodo" checked={metodo === m.id} onChange={() => setMetodo(m.id)} />
                    {m.label}
                  </label>
                ))}
              </div>
              <p className="nueva__nota">
                El pago con monedero lo hace el propio cliente desde la tienda. Los pagos son una simulación.
              </p>
            </div>
          </div>

          <div className="nueva__acciones">
            <button className="nueva__btn nueva__btn--ghost" onClick={() => setPaso(2)}>
              Anterior
            </button>
            <button className="nueva__btn nueva__btn--gold" disabled={!cotizacion} onClick={confirmar}>
              Confirmar orden
            </button>
          </div>
        </section>
      )}
    </Layout>
  );
}