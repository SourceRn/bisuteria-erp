import "./EstadoOrden.css";

export default function EstadoOrden({ estado }) {
  return <span className={`estado-orden estado-orden--${estado}`}>{estado}</span>;
}