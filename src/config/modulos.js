const CRM_URL = import.meta.env.VITE_CRM_URL || "http://localhost:5175";
const SCM_URL = import.meta.env.VITE_SCM_URL || "http://localhost:5176";

// "ruta" = pantalla de este ERP. "url" = otra app del sistema (CRM o SCM).
export const CATALOGO_MODULOS = {
  inicio: { label: "Inicio", ruta: "/", end: true },
  clientes: { label: "Clientes (CRM)", url: `${CRM_URL}/clientes` },
  productos: { label: "Productos (SCM)", url: `${SCM_URL}/productos` },
  inventario: { label: "Inventario (SCM)", url: `${SCM_URL}/inventario` },
  ordenes: { label: "Órdenes (ERP)", ruta: "/ordenes" },
  reportes: { label: "Reportes", ruta: "/reportes" },
  nivel_erp: { label: "Nivel ERP", ruta: "/nivel-erp" },
  usuarios: { label: "Usuarios", ruta: "/usuarios" },
  mi_actividad: { label: "Mi actividad (CRM)", url: `${CRM_URL}/mi-actividad` },
  promociones: { label: "Promociones", ruta: "/promociones" },
  impuestos: { label: "Impuestos", ruta: "/impuestos" },
  monedero: { label: "Monedero", ruta: "/monedero" },
    tickets: { label: "Atención a clientes (CRM)", url: `${CRM_URL}/tickets` },
};