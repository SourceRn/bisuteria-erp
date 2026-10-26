import { NavLink } from "react-router-dom";
import { IconX, IconExternalLink } from "@tabler/icons-react";
import { useAuth } from "../../context/AuthContext";
import { CATALOGO_MODULOS } from "../../config/modulos";
import "./Sidebar.css";

export default function Sidebar({ isOpen, onClose }) {
  const { acceso } = useAuth();

  // Menu dinamico: solo los modulos que el backend entrega para el rol del usuario
  const modulos = (acceso?.modulos || [])
    .map((clave) => ({ clave, ...CATALOGO_MODULOS[clave] }))
    .filter((m) => m.label);

  return (
    <>
      {isOpen && <div className="sidebar-overlay" onClick={onClose} />}

      <aside className={`sidebar ${isOpen ? "sidebar--open" : ""}`}>
        <div className="sidebar__header">
          <span className="sidebar__brand">Yatzari ERP</span>
          <button className="sidebar__close" onClick={onClose} aria-label="Cerrar menú">
            <IconX size={20} stroke={1.6} />
          </button>
        </div>

        <nav className="sidebar__nav">
          {modulos.map((m) =>
            m.url ? (
              <a key={m.clave} href={m.url} className="sidebar__link">
                {m.label}
                <IconExternalLink size={14} stroke={1.6} className="sidebar__external" />
              </a>
            ) : (
              <NavLink
                key={m.clave}
                to={m.ruta}
                end={m.end}
                onClick={onClose}
                className={({ isActive }) => `sidebar__link ${isActive ? "is-active" : ""}`}
              >
                {m.label}
              </NavLink>
            )
          )}
        </nav>
      </aside>
    </>
  );
}