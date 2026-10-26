import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import Layout from "../components/layout/Layout";
import { getMetricasErp } from "../services/api";
import { moneda, etiquetaMes } from "../utils/formato";
import "./Reportes.css";

export default function Reportes() {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    getMetricasErp()
      .then(setDatos)
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  if (cargando) return <Layout titulo="Reportes"><p>Cargando...</p></Layout>;
  if (error) return <Layout titulo="Reportes"><p className="reportes__error">Error: {error}</p></Layout>;

  const ventasPorMes = datos.ventas_por_mes.map((m) => ({ mes: etiquetaMes(m.mes), total: m.total }));
  const inv = datos.inventario;
  const datosInventario = [
    { name: "Stock suficiente", value: inv.productos_saludables },
    { name: "Stock bajo", value: inv.productos_stock_bajo },
  ];

  return (
    <Layout titulo="Reportes">
      <div className="reportes__grid">
        <section className="reportes__panel reportes__panel--ancho">
          <h2>Ventas por mes (últimos 6 meses)</h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={ventasPorMes}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EFE9DE" />
              <XAxis dataKey="mes" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip formatter={(v) => moneda(v)} />
              <Bar dataKey="total" name="Ventas" fill="#B8935A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="reportes__panel">
          <h2>Productos más vendidos</h2>
          {datos.productos_mas_vendidos.length === 0 ? (
            <p className="reportes__empty">Aún no hay ventas procesadas.</p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={datos.productos_mas_vendidos} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE9DE" />
                <XAxis type="number" fontSize={12} allowDecimals={false} />
                <YAxis type="category" dataKey="nombre" fontSize={11} width={110} />
                <Tooltip />
                <Bar dataKey="total_vendido" name="Unidades" fill="#9CAE93" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="reportes__panel">
          <h2>Inventario disponible</h2>
          <div className="reportes__donut">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={datosInventario} dataKey="value" nameKey="name" innerRadius={62} outerRadius={88}>
                  <Cell fill="#9CAE93" />
                  <Cell fill="#E8C4C4" />
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="reportes__donut-centro">
              <strong>{inv.porcentaje_saludable}%</strong>
              <span>con stock suficiente</span>
            </div>
          </div>
          <ul className="reportes__leyenda">
            <li><i style={{ background: "#9CAE93" }} />{inv.productos_saludables} productos con stock suficiente</li>
            <li><i style={{ background: "#E8C4C4" }} />{inv.productos_stock_bajo} productos con stock bajo</li>
            <li>{inv.unidades} unidades en total</li>
          </ul>
        </section>
      </div>
    </Layout>
  );
}