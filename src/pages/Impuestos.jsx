import { useCallback, useEffect, useState } from "react";
import { IconPlus, IconX } from "@tabler/icons-react";
import Layout from "../components/layout/Layout";
import { getImpuestos, crearImpuesto, actualizarImpuesto, eliminarImpuesto } from "../services/api";
import { moneda } from "../utils/formato";
import "./Admin.css";

const VACIO = { nombre: "", tasa: "", activo: true };

export default function Impuestos() {
  const [impuestos, setImpuestos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState(null);

  const cargar = useCallback(() => {
    getImpuestos()
      .then(setImpuestos)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Cada impuesto activo se calcula sobre el mismo precio base (no se encadenan)
  const tasaActiva = impuestos.filter((i) => i.activo).reduce((acc, i) => acc + i.tasa, 0);
  const ejemplo = Math.round(1000 * tasaActiva) / 100;

  function abrir(i) {
    setErrorForm(null);
    setForm(i ? { id: i.id, nombre: i.nombre, tasa: String(i.tasa), activo: i.activo } : VACIO);
  }

  function setCampo(e) {
    const { name, type, checked, value } = e.target;
    setForm((p) => ({ ...p, [name]: type === "checkbox" ? checked : value }));
  }

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setErrorForm(null);
    const datos = { nombre: form.nombre, tasa: Number(form.tasa), activo: form.activo };
    try {
      if (form.id) await actualizarImpuesto(form.id, datos);
      else await crearImpuesto(datos);
      setForm(null);
      cargar();
    } catch (err) {
      setErrorForm(err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function alternar(i) {
    setError(null);
    try {
      await actualizarImpuesto(i.id, { activo: !i.activo });
      cargar();
    } catch (err) {
      setError(err.message);
    }
  }

  async function eliminar(i) {
    if (!window.confirm(`¿Eliminar el impuesto "${i.nombre}"? Las órdenes ya cobradas conservan su desglose.`)) return;
    setError(null);
    try {
      await eliminarImpuesto(i.id);
      cargar();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Layout titulo="Impuestos">
      <div className="adm-toolbar">
        <p className="adm-nota">Los impuestos activos se suman solos al total en la tienda y en las órdenes del ERP.</p>
        <button className="adm-btn-new" onClick={() => abrir(null)}>
          <IconPlus size={15} stroke={2} /> Nuevo impuesto
        </button>
      </div>

      {error && <p className="adm-error">Error: {error}</p>}

      <div className="adm-panel">
        <h2>Cómo se aplican hoy</h2>
        {tasaActiva > 0 ? (
          <p className="adm-nota">
            Con los impuestos activos ({tasaActiva}% en total), una compra de {moneda(1000)} paga {moneda(ejemplo)} de impuestos:
            total de {moneda(1000 + ejemplo)}. Un cambio de tasa solo afecta compras nuevas.
          </p>
        ) : (
          <p className="adm-nota">No hay impuestos activos: las compras se cobran sin impuestos.</p>
        )}
      </div>

      {cargando ? (
        <p>Cargando...</p>
      ) : (
        <div className="table-scroll">
          <table className="adm-table">
            <thead>
              <tr><th>Impuesto</th><th>Tasa</th><th>Estado</th><th></th></tr>
            </thead>
            <tbody>
              {impuestos.map((i) => (
                <tr key={i.id}>
                  <td className="adm-nombre">{i.nombre}</td>
                  <td>{i.tasa}%</td>
                  <td>
                    <span className={`adm-badge adm-badge--${i.activo ? "activo" : "inactivo"}`}>
                      {i.activo ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td>
                    <div className="adm-acciones">
                      <button className="adm-btn-texto" onClick={() => abrir(i)}>Editar</button>
                      <button className="adm-btn-texto" onClick={() => alternar(i)}>{i.activo ? "Desactivar" : "Activar"}</button>
                      <button className="adm-btn-texto adm-btn-texto--peligro" onClick={() => eliminar(i)}>Eliminar</button>
                    </div>
                  </td>
                </tr>
              ))}
              {impuestos.length === 0 && (
                <tr><td colSpan={4} className="adm-empty">Todavía no hay impuestos configurados.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <div className="adm-overlay" onClick={() => setForm(null)}>
          <form className="adm-modal adm-form" onClick={(e) => e.stopPropagation()} onSubmit={guardar}>
            <button type="button" className="adm-modal-close" onClick={() => setForm(null)} aria-label="Cerrar">
              <IconX size={18} />
            </button>
            <h2>{form.id ? "Editar impuesto" : "Nuevo impuesto"}</h2>

            <label>
              Nombre
              <input type="text" name="nombre" required minLength={2} maxLength={40} placeholder="Ej. IVA" value={form.nombre} onChange={setCampo} />
            </label>
            <label>
              Tasa (%)
              <input type="number" name="tasa" required min="0" max="100" step="0.01" value={form.tasa} onChange={setCampo} />
            </label>
            <label className="adm-check">
              <input type="checkbox" name="activo" checked={form.activo} onChange={setCampo} />
              Impuesto activo
            </label>

            {errorForm && <p className="adm-error">{errorForm}</p>}

            <div className="adm-actions">
              <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setForm(null)}>Cancelar</button>
              <button type="submit" className="adm-btn adm-btn--primary" disabled={guardando}>
                {guardando ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}