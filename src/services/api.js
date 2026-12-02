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
    const detalle = Array.isArray(cuerpo.detalles) ? cuerpo.detalles.map((d) => d.mensaje).join(". ") : "";
    const error = new Error(detalle || cuerpo.error || `Error ${res.status}`);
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

// Cotizacion (publica): el asistente de nueva orden muestra los totales reales
export const cotizarOrden = (items) =>
  request("/ordenes/cotizar", { method: "POST", body: JSON.stringify({ items }) });

// Promociones
export const getPromociones = () => request("/promociones");
export const crearPromocion = (datos) => request("/promociones", { method: "POST", body: JSON.stringify(datos) });
export const actualizarPromocion = (id, datos) =>
  request(`/promociones/${id}`, { method: "PUT", body: JSON.stringify(datos) });
export const cambiarActivaPromocion = (id, activa) =>
  request(`/promociones/${id}/activa`, { method: "PUT", body: JSON.stringify({ activa }) });
export const eliminarPromocion = (id) => request(`/promociones/${id}`, { method: "DELETE" });

// Impuestos
export const getImpuestos = () => request("/impuestos");
export const crearImpuesto = (datos) => request("/impuestos", { method: "POST", body: JSON.stringify(datos) });
export const actualizarImpuesto = (id, datos) =>
  request(`/impuestos/${id}`, { method: "PUT", body: JSON.stringify(datos) });
export const eliminarImpuesto = (id) => request(`/impuestos/${id}`, { method: "DELETE" });

// Monedero (administracion)
export const getMonederos = (params = {}) => request(`/monederos${qs(params)}`);
export const getResumenMonederos = () => request("/monederos/resumen");
export const getDetalleMonedero = (clienteId) => request(`/monederos/${clienteId}`);
export const ajustarMonedero = (clienteId, datos) =>
  request(`/monederos/${clienteId}/ajustar`, { method: "POST", body: JSON.stringify(datos) });