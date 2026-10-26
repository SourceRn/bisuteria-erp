import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { IconExternalLink } from "@tabler/icons-react";
import Layout from "../components/layout/Layout";
import EstadoOrden from "../components/ui/EstadoOrden";
import { useAuth } from "../context/AuthContext";
import { getMetricasErp } from "../services/api";
import { CATALOGO_MODULOS } from "../config/modulos";
import { moneda, fechaCorta } from "../utils/formato";
import "./Dashboard.css";

function Kpi({ etiqueta, valor }) {
  return (
    <div className="dashboard__kpi">
      <p className="dashboard__kpi-label">{etiqueta}</p>
      <p className="dashboard__kpi-value">{valor}</p>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { acceso } = useAuth();
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    getMetricasErp()
      .then(setDatos)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  const puede = (modulo) => acceso?.modulos.includes(modulo);

  return (
    <Layout titulo="Dashboard ERP">
      {cargando && <p>Cargando...</p>}
      {error && <p className="dashboard__error">Error: {error}</p>}

      {datos && (
        <>
          <div className="dashboard__kpis">
            <Kpi etiqueta="Ventas totales" valor={moneda(datos.ventas_totales)} />
            <Kpi etiqueta="Órdenes procesadas" valor={datos.ordenes_procesadas} />
            <Kpi etiqueta="Clientes activos" valor={datos.clientes_activos} />
            <Kpi etiqueta="Productos vendidos" valor={datos.productos_vendidos} />
          </div>

          <h2 className="dashboard__section-title">Centro de operaciones</h2>
          <div className="dashboard__ops">
            <div className="dashboard__op">
              <p className="dashboard__op-tag">Clientes · CRM</p>
              <p className="dashboard__op-main">
                {datos.clientes_activos} <span>activos de {datos.clientes_totales} registrados</span>
              </p>
              {puede("clientes") && (
                <a href={CATALOGO_MODULOS.clientes.url} className="dashboard__link">
                  Abrir CRM <IconExternalLink size={13} stroke={1.8} />
                </a>
              )}
            </div>

            <div className="dashboard__op">
              <p className="dashboard__op-tag">Inventario · SCM</p>
              <p className="dashboard__op-main">
                {datos.inventario.unidades} <span>unidades disponibles</span>
              </p>
              <ul className="dashboard__op-list">
                <li><strong>{datos.inventario.productos_stock_bajo}</strong> productos con stock bajo</li>
                <li><strong>{datos.scm.pedidos_proveedor_pendientes}</strong> pedidos a proveedores por atender</li>
              </ul>
              {puede("inventario") && (
                <a href={CATALOGO_MODULOS.inventario.url} className="dashboard__link">
                  Abrir SCM <IconExternalLink size={13} stroke={1.8} />
                </a>
              )}
            </div>

            <div className="dashboard__op">
              <p className="dashboard__op-tag">Órdenes · ERP</p>
              <p className="dashboard__op-main">
                {datos.ordenes_pendientes} <span>pendientes</span>
              </p>
              <ul className="dashboard__op-list">
                <li><strong>{datos.ordenes_procesadas}</strong> procesadas</li>
                <li><strong>{datos.ordenes_canceladas}</strong> canceladas</li>
              </ul>
            </div>
          </div>

          <div className="dashboard__panel">
            <h2 className="dashboard__section-title">Órdenes recientes</h2>
            {datos.ordenes_recientes.length === 0 ? (
              <p className="dashboard__empty">Todavía no hay órdenes registradas.</p>
            ) : (
              <div className="table-scroll">
                <table className="dashboard__table">
                  <thead>
                    <tr>
                      <th>Folio</th>
                      <th>Cliente</th>
                      <th>Fecha</th>
                      <th>Total</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {datos.ordenes_recientes.map((o) => (
                      <tr key={o.id} className="dashboard__row" onClick={() => navigate("/ordenes")}>
                        <td><span className="dashboard__folio">{o.folio_texto}</span></td>
                        <td>{o.cliente_nombre}</td>
                        <td>{fechaCorta(o.fecha)}</td>
                        <td>{moneda(o.total)}</td>
                        <td><EstadoOrden estado={o.estado} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </Layout>
  );
}