import { Link } from "react-router-dom";
import Layout from "../components/layout/Layout";
import { useAuth } from "../context/AuthContext";

export default function SinAcceso() {
  const { acceso } = useAuth();

  return (
    <Layout titulo="Sin acceso">
      <p style={{ color: "var(--color-text-soft)", marginBottom: 16 }}>
        Tu rol ({acceso?.etiqueta}) no tiene permiso para ver esta sección.
      </p>
      <Link to="/" style={{ color: "var(--color-lavender-dark)", fontWeight: 500 }}>
        Volver al inicio
      </Link>
    </Layout>
  );
}