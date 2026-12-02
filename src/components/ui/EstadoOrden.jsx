import "./EstadoOrden.css";

const ETIQUETAS = {
  pendiente: "pendiente",
  procesada: "procesada",
  en_envio: "en envío",
  entregada: "entregada",
  cancelada: "cancelada",
};

export default function EstadoOrden({ estado }) {
  return <span className={`estado-orden estado-orden--${estado}`}>{ETIQUETAS[estado] || estado}</span>;
}