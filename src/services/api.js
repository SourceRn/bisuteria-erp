import { supabase } from "./supabase";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

async function request(path, options = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (!res.ok) {
    const cuerpo = await res.json().catch(() => ({}));
    const error = new Error(cuerpo.error || `Error ${res.status}`);
    error.status = res.status; // permite distinguir 401/403 de una API caida
    throw error;
  }

  if (res.status === 204) return null;
  return res.json();
}

const qs = (params) => {
  const q = new URLSearchParams(params).toString();
  return q ? `?${q}` : "";
};

// Auth y roles
export const loginApi = (correo, password) =>
  request("/auth/login", { method: "POST", body: JSON.stringify({ correo, password }) });
export const getMiRol = () => request("/usuarios/rol");
export const getUsuarioActual = () => request("/usuarios/me");

// ERP
export const getMetricasErp = () => request("/erp/metricas");
export const getEstadoErp = () => request("/erp/estado");
export const actualizarEstadoErp = (datos) =>
  request("/erp/estado", { method: "PUT", body: JSON.stringify(datos) });

// Ordenes (Dia 4)
export const getOrdenes = (params = {}) => request(`/ordenes${qs(params)}`);
export const getOrden = (id) => request(`/ordenes/${id}`);
export const procesarOrden = (datos) =>
  request("/ordenes/procesar", { method: "POST", body: JSON.stringify(datos) });
export const actualizarEstadoOrden = (id, estado) =>
  request(`/ordenes/${id}/estado`, { method: "PUT", body: JSON.stringify({ estado }) });

// Datos que el ERP integra desde CRM y SCM (asistente de nueva orden, Dia 4)
export const getClientes = (params = {}) => request(`/clientes${qs(params)}`);
export const getProductos = (params = {}) => request(`/productos${qs(params)}`);

// Usuarios (Dia 5)
export const getUsuarios = () => request("/usuarios");
export const cambiarRolUsuario = (id, rol) =>
  request(`/usuarios/${id}/rol`, { method: "PUT", body: JSON.stringify({ rol }) });

export const getRoles = () => request("/usuarios/roles");