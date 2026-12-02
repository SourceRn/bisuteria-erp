import { useCallback, useEffect, useState } from "react";
import { IconX } from "@tabler/icons-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ResponsiveContainer } from "recharts";
import Layout from "../components/layout/Layout";
import { getMonederos, getResumenMonederos, getDetalleMonedero, ajustarMonedero } from "../services/api";
import { moneda, fechaCorta, fechaHora, etiquetaMes } from "../utils/formato";
import "./Admin.css";

const TIPOS = { recarga: "Recarga", pago: "Pago", reembolso: "Reembolso", ajuste: "Ajuste" };
const AJUSTE_VACIO = { operacion: "agregar", monto: "", motivo: "" };

export default function Monedero() {
  const [resumen, setResumen] = useState(null);
  const [monederos, setMonederos] = useState([]);
  const [buscar, setBuscar] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [detalleId, setDetalleId] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [errorDetalle, setErrorDetalle] = useState(null);
  const [ajuste, setAjuste] = useState(AJUSTE_VACIO);
  const [ajustando, setAjustando] = useState(false);

  const cargarLista = useCallback(() => {
    const params = buscar ? { buscar } : {};
    Promise.all([getMonederos(params), getResumenMonederos()])
      .then(([m, r]) => {
        setMonederos(m);
        setResumen(r);
      })
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, [buscar]);

  useEffect(() => {
    const t = setTimeout(cargarLista, 300);
    return () => clearTimeout(t);
  }, [cargarLista]);

  async function abrirDetalle(clienteId) {
    setDetalleId(clienteId);
    setDetalle(null);
    setErrorDetalle(null);
    try {
      setDetalle(await getDetalleMonedero(clienteId));
    } catch (err) {
      setErrorDetalle(err.message);
    }
  }

  function cerrar() {
    setDetalleId(null);
    setDetalle(null);
    setAjuste(AJUSTE_VACIO);
    setErrorDetalle(null);
  }

  async function aplicarAjuste(e) {
    e.preventDefault();
    setAjustando(true);
    setErrorDetalle(null);
    const monto = Number(ajuste.monto) * (ajuste.operacion === "descontar" ? -1 : 1);
    try {
      await ajustarMonedero(detalleId, { monto, motivo: ajuste.motivo });
      setAjuste(AJUSTE_VACIO);
      await abrirDetalle(detalleId);
      cargarLista();
    } catch (err) {
      setErrorDetalle(err.message);
    } finally {
      setAjustando(false);
    }
  }

  const porMes = resumen?.por_mes.map((m) => ({ mes: etiquetaMes(m.mes), Recargas: m.recargas, Pagos: m.pagos })) || [];

  return (
    <Layout titulo="Monedero">
      {error && <p className="adm-error">Error: {error}</p>}

      {resumen && (
        <>
          <div className="adm-kpis">
            <div className="adm-kpi"><p className="adm-kpi__label">Saldo total en monederos</p><p className="adm-kpi__value">{moneda(resumen.saldo_total)}</p></div>
            <div className="adm-kpi"><p className="adm-kpi__label">Monederos con saldo</p><p className="adm-kpi__value">{resumen.monederos_con_saldo} de {resumen.monederos_totales}</p></div>
            <div className="adm-kpi"><p className="adm-kpi__label">Total recargado</p><p className="adm-kpi__value">{moneda(resumen.total_recargado)}</p></div>
            <div className="adm-kpi"><p className="adm-kpi__label">Total gastado</p><p className="adm-kpi__value">{moneda(resumen.total_gastado)}</p></div>
          </div>

          <div className="adm-panel">
            <h2>Uso del monedero (últimos 6 meses)</h2>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={porMes}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE9DE" />
                <XAxis dataKey="mes" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v) => moneda(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Recargas" fill="#9CAE93" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Pagos" fill="#B8935A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}

      <div className="adm-toolbar">
        <input type="text" className="adm-search" placeholder="Buscar por cliente o correo..." value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      </div>
      <p className="adm-nota" style={{ marginBottom: 14 }}>Aparecen los clientes que ya usaron su monedero. Haz clic en uno para ver sus movimientos o ajustar su saldo.</p>

      {cargando ? (
        <p>Cargando...</p>
      ) : (
        <div className="table-scroll">
          <table className="adm-table">
            <thead>
              <tr><th>Cliente</th><th>Correo</th><th>Saldo</th><th>Recargado</th><th>Gastado</th><th>Actualizado</th></tr>
            </thead>
            <tbody>
              {monederos.map((m) => (
                <tr key={m.id} className="adm-row" onClick={() => abrirDetalle(m.cliente_id)}>
                  <td className="adm-nombre">{m.cliente_nombre}</td>
                  <td>{m.cliente_correo}</td>
                  <td>{moneda(m.saldo)}</td>
                  <td>{moneda(m.total_recargado)}</td>
                  <td>{moneda(m.total_gastado)}</td>
                  <td>{fechaCorta(m.actualizado)}</td>
                </tr>
              ))}
              {monederos.length === 0 && (
                <tr><td colSpan={6} className="adm-empty">No hay monederos con esa búsqueda.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {detalleId && (
        <div className="adm-overlay" onClick={cerrar}>
          <div className="adm-modal adm-modal--ancho" onClick={(e) => e.stopPropagation()}>
            <button className="adm-modal-close" onClick={cerrar} aria-label="Cerrar">
              <IconX size={18} />
            </button>

            {!detalle ? (
              errorDetalle ? <p className="adm-error">{errorDetalle}</p> : <p>Cargando...</p>
            ) : (
              <>
                <h2>{detalle.cliente.nombre}</h2>
                <p className="adm-nota">{detalle.cliente.correo}</p>
                <p style={{ fontSize: 28, fontWeight: 500, margin: "10px 0 20px" }}>{moneda(detalle.saldo)}</p>

                <form className="adm-form" onSubmit={aplicarAjuste}>
                  <h3 style={{ fontSize: 15 }}>Ajustar saldo</h3>
                  <div className="adm-form-fila">
                    <label>
                      Operación
                      <select value={ajuste.operacion} onChange={(e) => setAjuste((p) => ({ ...p, operacion: e.target.value }))}>
                        <option value="agregar">Agregar saldo</option>
                        <option value="descontar">Descontar saldo</option>
                      </select>
                    </label>
                    <label>
                      Monto
                      <input type="number" required min="0.01" max="50000" step="0.01" value={ajuste.monto} onChange={(e) => setAjuste((p) => ({ ...p, monto: e.target.value }))} />
                    </label>
                  </div>
                  <label>
                    Motivo (queda registrado con tu nombre)
                    <input type="text" required minLength={5} maxLength={200} placeholder="Ej. Recarga manual por transferencia confirmada" value={ajuste.motivo} onChange={(e) => setAjuste((p) => ({ ...p, motivo: e.target.value }))} />
                  </label>
                  {errorDetalle && <p className="adm-error">{errorDetalle}</p>}
                  <div className="adm-actions" style={{ marginTop: 0 }}>
                    <button type="submit" className="adm-btn adm-btn--primary" disabled={ajustando}>
                      {ajustando ? "Aplicando..." : "Aplicar ajuste"}
                    </button>
                  </div>
                </form>

                <h3 style={{ fontSize: 15, margin: "22px 0 10px" }}>Movimientos</h3>
                <div className="table-scroll">
                  <table className="adm-table">
                    <thead>
                      <tr><th>Fecha</th><th>Tipo</th><th>Detalle</th><th>Monto</th><th>Saldo</th></tr>
                    </thead>
                    <tbody>
                      {detalle.movimientos.map((m) => (
                        <tr key={m.id}>
                          <td>{fechaHora(m.fecha)}</td>
                          <td>{TIPOS[m.tipo] || m.tipo}</td>
                          <td className="adm-trunc">
                            {m.descripcion}
                            {m.usuario_nombre && m.tipo === "ajuste" ? ` · ${m.usuario_nombre}` : ""}
                          </td>
                          <td className={m.monto > 0 ? "adm-mas" : "adm-menos"}>
                            {m.monto > 0 ? "+" : "−"}{moneda(Math.abs(m.monto))}
                          </td>
                          <td>{moneda(m.saldo_resultante)}</td>
                        </tr>
                      ))}
                      {detalle.movimientos.length === 0 && (
                        <tr><td colSpan={5} className="adm-empty">Sin movimientos.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}