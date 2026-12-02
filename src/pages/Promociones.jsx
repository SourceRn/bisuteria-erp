import { useCallback, useEffect, useState } from "react";
import { IconPlus, IconX } from "@tabler/icons-react";
import Layout from "../components/layout/Layout";
import {
  getPromociones,
  crearPromocion,
  actualizarPromocion,
  cambiarActivaPromocion,
  eliminarPromocion,
  getProductos,
} from "../services/api";
import { moneda, fechaCorta } from "../utils/formato";
import "./Admin.css";

const VACIA = {
  nombre: "", tipo: "porcentaje", valor: "", fecha_inicio: "", fecha_fin: "",
  aplica_a_todos: true, producto_ids: [], activa: true,
};

// ISO (UTC) -> "AAAA-MM-DD" en hora local, para el <input type="date">
const aInputFecha = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const desdePromocion = (p) => ({
  id: p.id,
  nombre: p.nombre,
  tipo: p.tipo,
  valor: String(p.valor),
  fecha_inicio: aInputFecha(p.fecha_inicio),
  fecha_fin: aInputFecha(p.fecha_fin),
  aplica_a_todos: p.aplica_a_todos,
  producto_ids: p.productos.map((x) => x.id),
  activa: p.activa,
});

function estadoDe(p) {
  if (!p.activa) return { clave: "pausada", texto: "Pausada" };
  const ahora = Date.now();
  if (new Date(p.fecha_inicio) > ahora) return { clave: "programada", texto: "Programada" };
  if (p.fecha_fin && new Date(p.fecha_fin) < ahora) return { clave: "vencida", texto: "Vencida" };
  return { clave: "vigente", texto: "Vigente" };
}

function FormPromocion({ inicial, productos, onCerrar, onGuardado }) {
  const [form, setForm] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  function setCampo(e) {
    const { name, type, checked, value } = e.target;
    setForm((p) => ({ ...p, [name]: type === "checkbox" ? checked : value }));
  }

  function alternarProducto(id) {
    setForm((p) => ({
      ...p,
      producto_ids: p.producto_ids.includes(id) ? p.producto_ids.filter((x) => x !== id) : [...p.producto_ids, id],
    }));
  }

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setError(null);

    const datos = {
      nombre: form.nombre,
      tipo: form.tipo,
      valor: Number(form.valor),
      fecha_inicio: form.fecha_inicio ? new Date(`${form.fecha_inicio}T00:00:00`).toISOString() : null,
      fecha_fin: form.fecha_fin ? new Date(`${form.fecha_fin}T23:59:59`).toISOString() : null,
      activa: form.activa,
      aplica_a_todos: form.aplica_a_todos,
      ...(form.aplica_a_todos ? {} : { producto_ids: form.producto_ids }),
    };

    try {
      if (form.id) await actualizarPromocion(form.id, datos);
      else await crearPromocion(datos);
      onGuardado();
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  }

  return (
    <div className="adm-overlay" onClick={onCerrar}>
      <form className="adm-modal adm-form" onClick={(e) => e.stopPropagation()} onSubmit={guardar}>
        <button type="button" className="adm-modal-close" onClick={onCerrar} aria-label="Cerrar">
          <IconX size={18} />
        </button>
        <h2>{form.id ? "Editar promoción" : "Nueva promoción"}</h2>

        <label>
          Nombre
          <input type="text" name="nombre" required minLength={2} maxLength={80} placeholder="Ej. Temporada 10%" value={form.nombre} onChange={setCampo} />
        </label>

        <div className="adm-form-fila">
          <label>
            Tipo de descuento
            <select name="tipo" value={form.tipo} onChange={setCampo}>
              <option value="porcentaje">Porcentaje (%)</option>
              <option value="monto">Monto fijo ($)</option>
            </select>
          </label>
          <label>
            Valor
            <input type="number" name="valor" required min="0.01" max={form.tipo === "porcentaje" ? 100 : undefined} step="0.01" value={form.valor} onChange={setCampo} />
          </label>
        </div>

        <div className="adm-form-fila">
          <label>
            Inicio (vacío = hoy)
            <input type="date" name="fecha_inicio" value={form.fecha_inicio} onChange={setCampo} />
          </label>
          <label>
            Fin (vacío = sin fin)
            <input type="date" name="fecha_fin" value={form.fecha_fin} onChange={setCampo} />
          </label>
        </div>

        <label className="adm-check">
          <input type="checkbox" name="aplica_a_todos" checked={form.aplica_a_todos} onChange={setCampo} />
          Aplica a todos los productos
        </label>

        {!form.aplica_a_todos && (
          <div className="adm-productos">
            {productos.length === 0 && <span className="adm-nota">No hay productos registrados.</span>}
            {productos.map((p) => (
              <label key={p.id} className="adm-check">
                <input type="checkbox" checked={form.producto_ids.includes(p.id)} onChange={() => alternarProducto(p.id)} />
                {p.nombre}
              </label>
            ))}
          </div>
        )}

        <label className="adm-check">
          <input type="checkbox" name="activa" checked={form.activa} onChange={setCampo} />
          Promoción activa
        </label>

        <p className="adm-nota">Si un producto tiene varias promociones vigentes, se aplica la que más descuenta (no se acumulan).</p>
        {error && <p className="adm-error">{error}</p>}

        <div className="adm-actions">
          <button type="button" className="adm-btn adm-btn--ghost" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="adm-btn adm-btn--primary" disabled={guardando}>
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function Promociones() {
  const [promos, setPromos] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(null);

  const cargar = useCallback(() => {
    getPromociones()
      .then(setPromos)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  useEffect(() => {
    cargar();
    getProductos().then(setProductos).catch(() => {});
  }, [cargar]);

  async function alternarActiva(p) {
    setError(null);
    try {
      await cambiarActivaPromocion(p.id, !p.activa);
      cargar();
    } catch (err) {
      setError(err.message);
    }
  }

  async function eliminar(p) {
    if (!window.confirm(`¿Eliminar la promoción "${p.nombre}"? Las órdenes ya cobradas conservan su descuento.`)) return;
    setError(null);
    try {
      await eliminarPromocion(p.id);
      cargar();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Layout titulo="Promociones">
      <div className="adm-toolbar">
        <p className="adm-nota">Los descuentos se aplican solos en la tienda y en las órdenes del ERP mientras la promoción esté vigente.</p>
        <button className="adm-btn-new" onClick={() => setForm(VACIA)}>
          <IconPlus size={15} stroke={2} /> Nueva promoción
        </button>
      </div>

      {error && <p className="adm-error">Error: {error}</p>}

      {cargando ? (
        <p>Cargando...</p>
      ) : (
        <div className="table-scroll">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Promoción</th>
                <th>Descuento</th>
                <th>Aplica a</th>
                <th>Vigencia</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {promos.map((p) => {
                const est = estadoDe(p);
                return (
                  <tr key={p.id}>
                    <td className="adm-nombre">{p.nombre}</td>
                    <td>{p.tipo === "porcentaje" ? `${p.valor}%` : moneda(p.valor)}</td>
                    <td className="adm-trunc">
                      {p.aplica_a_todos ? "Todos los productos" : p.productos.map((x) => x.nombre).join(", ") || "—"}
                    </td>
                    <td>
                      {fechaCorta(p.fecha_inicio)} – {p.fecha_fin ? fechaCorta(p.fecha_fin) : "sin fin"}
                    </td>
                    <td><span className={`adm-badge adm-badge--${est.clave}`}>{est.texto}</span></td>
                    <td>
                      <div className="adm-acciones">
                        <button className="adm-btn-texto" onClick={() => setForm(desdePromocion(p))}>Editar</button>
                        <button className="adm-btn-texto" onClick={() => alternarActiva(p)}>{p.activa ? "Pausar" : "Activar"}</button>
                        <button className="adm-btn-texto adm-btn-texto--peligro" onClick={() => eliminar(p)}>Eliminar</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {promos.length === 0 && (
                <tr><td colSpan={6} className="adm-empty">Todavía no hay promociones.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <FormPromocion
          inicial={form}
          productos={productos}
          onCerrar={() => setForm(null)}
          onGuardado={() => {
            setForm(null);
            cargar();
          }}
        />
      )}
    </Layout>
  );
}