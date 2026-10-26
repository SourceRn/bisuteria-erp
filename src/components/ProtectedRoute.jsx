import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import SinAcceso from "../pages/SinAcceso";

// "modulo" es la clave que el backend entrega en /usuarios/rol (ej. "ordenes")
export default function ProtectedRoute({ modulo, children }) {
  const { session, acceso, cargando, errorAcceso, recargarAcceso, logout } = useAuth();

  if (cargando) return <div style={{ padding: 40 }}>Cargando...</div>;
  if (!session) return <Navigate to="/login" replace />;

  if (!acceso) {
    // sesion valida pero no se pudo cargar el perfil (API caida, por ejemplo)
    return (
      <div style={{ padding: 40 }}>
        <p style={{ marginBottom: 16 }}>
          No se pudo cargar tu perfil{errorAcceso ? `: ${errorAcceso}` : "."}
        </p>
        <button onClick={recargarAcceso} style={{ marginRight: 12 }}>Reintentar</button>
        <button onClick={logout}>Cerrar sesión</button>
      </div>
    );
  }

  if (modulo && !acceso.modulos.includes(modulo)) return <SinAcceso />;

  return children;
}