import { useEffect, useState } from "react";
import { IconCheck, IconExternalLink } from "@tabler/icons-react";
import Layout from "../components/layout/Layout";
import { useAuth } from "../context/AuthContext";
import { getUsuarios, getRoles, cambiarRolUsuario } from "../services/api";
import { CATALOGO_MODULOS } from "../config/modulos";
import "./Usuarios.css";

const CRM_URL = import.meta.env.VITE_CRM_URL || "http://localhost:5175";

export default function Usuarios() {
  const { perfil } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [guardandoId, setGuardandoId] = useState(null);

  useEffect(() => {
    Promise.all([getUsuarios(), getRoles()])
      .then(([u, r]) => {
        setUsuarios(u);
        setRoles(r);
      })
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  const etiqueta = (rol) => roles.find((r) => r.rol === rol)?.etiqueta || rol;

  async function handleCambiarRol(usuario, nuevoRol) {
    if (nuevoRol === usuario.rol) return;
    if (!window.confirm(`¿Cambiar el rol de ${usuario.nombre} a ${etiqueta(nuevoRol)}?`)) return;

    setGuardandoId(usuario.id);
    setError(null);
    try {
      await cambiarRolUsuario(usuario.id, nuevoRol);
      setUsuarios((prev) => prev.map((u) => (u.id === usuario.id ? { ...u, rol: nuevoRol } : u)));
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardandoId(null);
    }
  }

  if (cargando) return <Layout titulo="Usuarios y roles"><p>Cargando...</p></Layout>;

  return (
    <Layout titulo="Usuarios y roles">
      {error && <p className="usuarios__error">Error: {error}</p>}

      <h2 className="usuarios__titulo">Panel por rol</h2>
      <div className="usuarios__roles">
        {roles.map((r) => (
          <div key={r.rol} className="usuarios__rol-card">
            <h3>{r.etiqueta}</h3>
            <ul>
              {r.modulos.map((m) => (
                <li key={m}>
                  <IconCheck size={14} stroke={2.2} />
                  {CATALOGO_MODULOS[m]?.label || m}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="usuarios__cabecera">
        <h2 className="usuarios__titulo">Usuarios del sistema</h2>
        <a href={`${CRM_URL}/usuarios`} className="usuarios__enlace">
          Alta y baja de usuarios (CRM) <IconExternalLink size={13} stroke={1.8} />
        </a>
      </div>

      <div className="table-scroll">
        <table className="usuarios__table">
          <thead>
            <tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th></tr>
          </thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id}>
                <td>{u.nombre}</td>
                <td>{u.correo}</td>
                <td>
                  {u.id === perfil?.id ? (
                    <span className="usuarios__yo">{etiqueta(u.rol)} · Tú</span>
                  ) : (
                    <select
                      value={u.rol}
                      disabled={guardandoId === u.id}
                      onChange={(e) => handleCambiarRol(u, e.target.value)}
                      aria-label={`Rol de ${u.nombre}`}
                    >
                      {roles.map((r) => (
                        <option key={r.rol} value={r.rol}>{r.etiqueta}</option>
                      ))}
                    </select>
                  )}
                </td>
                <td>
                  <span className={`usuarios__estado usuarios__estado--${u.activo ? "activo" : "inactivo"}`}>
                    {u.activo ? "Activo" : "Inactivo"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="usuarios__nota">
        El cambio de rol se aplica de inmediato en el servidor. La persona verá su menú nuevo al recargar o volver a iniciar sesión.
      </p>
    </Layout>
  );
}