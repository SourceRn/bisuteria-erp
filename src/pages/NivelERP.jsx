import { useEffect, useState } from "react";
import { IconCheck } from "@tabler/icons-react";
import Layout from "../components/layout/Layout";
import { getEstadoErp, actualizarEstadoErp } from "../services/api";
import "./NivelERP.css";

const NIVELES = [
  {
    nombre: "Básico",
    resumen: "Procesos aislados",
    descripcion: "Los módulos existen y se usan por separado, con poca conexión entre ellos.",
  },
  {
    nombre: "Integrado",
    resumen: "Integración de procesos",
    descripcion: "Los módulos de CRM, SCM y ERP se encuentran integrados y funcionando de manera coordinada.",
  },
  {
    nombre: "Automatizado",
    resumen: "Operación automática",
    descripcion: "Las operaciones clave (ventas, inventario e historial) se ejecutan de forma automática, sin captura manual.",
  },
  {
    nombre: "Optimizado",
    resumen: "Mejora continua",
    descripcion: "Los procesos se miden y se mejoran de forma continua con indicadores y reportes completos.",
  },
];

export default function NivelERP() {
  const [estado, setEstado] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    getEstadoErp()
      .then(setEstado)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  async function guardar(cambios) {
    setGuardando(true);
    setError(null);
    try {
      setEstado(await actualizarEstadoErp(cambios));
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  function cambiarNivel(nivel) {
    if (nivel.nombre === estado.nivel) return;
    guardar({ nivel: nivel.nombre, descripcion: nivel.descripcion });
  }

  function alternarItem(indice) {
    const checklist = estado.checklist.map((it, i) => (i === indice ? { ...it, completado: !it.completado } : it));
    guardar({ checklist });
  }

  if (cargando) return <Layout titulo="Nivel de implementación ERP"><p>Cargando...</p></Layout>;
  if (!estado) return <Layout titulo="Nivel de implementación ERP"><p className="nivel__error">Error: {error}</p></Layout>;

  const indiceActual = Math.max(NIVELES.findIndex((n) => n.nombre === estado.nivel), 0);

  return (
    <Layout titulo="Nivel de implementación ERP">
      {error && <p className="nivel__error">Error: {error}</p>}

      <section className="nivel__panel">
        <p className="nivel__etiqueta">Evalúa el avance en la integración de procesos</p>

        <ol className="nivel__pasos">
          {NIVELES.map((n, i) => {
            const clase = i < indiceActual ? "hecho" : i === indiceActual ? "actual" : "pendiente";
            return (
              <li key={n.nombre} className={`nivel__paso nivel__paso--${clase}`}>
                <button onClick={() => cambiarNivel(n)} disabled={guardando}>
                  <span className="nivel__punto">{i < indiceActual ? <IconCheck size={14} stroke={2.5} /> : i + 1}</span>
                  <span className="nivel__paso-nombre">{n.nombre}</span>
                  <span className="nivel__paso-resumen">{n.resumen}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="nivel__actual">
          <p className="nivel__actual-titulo">Nivel actual: {estado.nivel}</p>
          <p className="nivel__actual-desc">{estado.descripcion || NIVELES[indiceActual].descripcion}</p>
        </div>
      </section>

      <section className="nivel__panel">
        <div className="nivel__avance-head">
          <h2>Checklist de avance</h2>
          <strong>{estado.avance}%</strong>
        </div>
        <div className="nivel__barra">
          <div className="nivel__barra-relleno" style={{ width: `${estado.avance}%` }} />
        </div>

        <ul className="nivel__checklist">
          {estado.checklist.map((it, i) => (
            <li key={it.item}>
              <label>
                <input type="checkbox" checked={it.completado} onChange={() => alternarItem(i)} disabled={guardando} />
                <span className={it.completado ? "is-hecho" : ""}>{it.item}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>
    </Layout>
  );
}