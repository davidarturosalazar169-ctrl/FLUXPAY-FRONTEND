import { useNavigate } from "react-router-dom";
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import {
  FaChartLine, FaShoppingBag, FaBoxes, FaReceipt, FaFileDownload,
  FaWallet, FaQrcode, FaCreditCard, FaExchangeAlt, FaExclamationCircle
} from "react-icons/fa";
// Dashboard de NEGOCIO: utiliza los endpoints protegidos existentes de Laravel.
const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const money = n => Number(n || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
const number = n => Number(n || 0).toLocaleString("es-MX");
const toNumber = n => Number(n || 0);
const emptySummary = { total: 0, efectivo: 0, qr: 0, tarjeta: 0, transferencia: 0 };
function filtrosMes(mes) {
  if (mes === "todos") return {};
  const [year, month] = mes.split("-").map(Number);
  if (!year || !month || month < 1 || month > 12) return {};
  const ultimo = new Date(year, month, 0).getDate();
  return { desde: `${mes}-01`, hasta: `${mes}-${String(ultimo).padStart(2, "0")}` };
}
const months = [
  ["todos", "Todos los meses"],
  ["2025-12", "Diciembre 2025"],
  ...Array.from({ length: 12 }, (_, i) => [
    `2026-${String(i + 1).padStart(2, "0")}`,
    new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric", timeZone: "UTC" })
      .format(new Date(Date.UTC(2026, i, 1))).replace(/^./, x => x.toUpperCase())
  ])
];
const methods = [
  { key: "efectivo", label: "Efectivo", color: "#3b82f6", icon: FaWallet },
  { key: "qr", label: "Código QR", color: "#64748b", icon: FaQrcode },
  { key: "tarjeta", label: "Tarjeta", color: "#10b981", icon: FaCreditCard },
  { key: "transferencia", label: "Transferencia", color: "#f59e0b", icon: FaExchangeAlt }
];
function LineChart({ rows }) {
  const data = useMemo(() => [...rows]
    .filter(d => d.fecha && Number.isFinite(Number(d.total)))
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))), [rows]);
  if (!data.length) return <div className="ip-empty">No hay movimientos registrados en este periodo.</div>;
  const W = 900, H = 205, L = 64, R = 18, T = 16, B = 35;
  const max = Math.max(1, ...data.map(d => toNumber(d.total)));
  const ceil = max * 1.1;
  const x = i => L + (data.length === 1 ? (W - L - R) / 2 : i * (W - L - R) / (data.length - 1));
  const y = v => H - B - (v / ceil) * (H - B - T);
  const points = data.map((d, i) => ({ x: x(i), y: y(toNumber(d.total)), d }));
  const path = points.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ");
  const fmt = v => v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : Math.round(v).toString();
  return <div className="ip-chart">
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img"
      aria-label="Gráfica de ingresos diarios según el periodo seleccionado">
      {[0, 1, 2, 3, 4].map(i => {
        const value = ceil * i / 4, yy = y(value);
        return <g key={i}>
          <line x1={L} x2={W - R} y1={yy} y2={yy} stroke="#e7edf5" strokeDasharray="4 6" />
          <text x={L - 12} y={yy + 4} fontSize="11" textAnchor="end" fill="#94a3b8">{fmt(value)}</text>
        </g>;
      })}
      {data.length > 1 && <path d={`${path} L ${points[points.length - 1].x} ${H - B} L ${points[0].x} ${H - B} Z`}
        fill="#3b82f6" opacity=".06" />}
      {data.length > 1 && <path d={path} fill="none" stroke="#3b82f6" strokeWidth="3"
        strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
      {points.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="4" fill="#3b82f6">
        <title>{`${p.d.fecha}: ${money(p.d.total)}`}</title>
      </circle>)}
      <text x={L} y={H - 6} fontSize="11" fill="#94a3b8">{data[0].fecha}</text>
      {data.length > 1 && <text x={W - R} y={H - 6} fontSize="11" textAnchor="end" fill="#94a3b8">
        {data[data.length - 1].fecha}
      </text>}
    </svg>
    {data.length === 1 && <div className="ip-one-point">Un solo día con ventas registradas: {money(data[0].total)}</div>}
  </div>;
}
function Donut({ summary }) {
  const values = methods.map(m => ({ ...m, amount: toNumber(summary[m.key]) }));
  const total = values.reduce((sum, m) => sum + m.amount, 0);
  let offset = 0;
  return <div className="ip-pay-layout">
    <div className="ip-donut">
      <svg viewBox="0 0 120 120" role="img" aria-label="Distribución de ingresos por método de pago">
        <circle cx="60" cy="60" r="43" stroke="#edf2f7" strokeWidth="16" fill="none" />
        {total > 0 && values.map(m => {
          const length = m.amount / total * (2 * Math.PI * 43);
          const part = <circle key={m.key} cx="60" cy="60" r="43" fill="none"
            stroke={m.color} strokeWidth="16" strokeDasharray={`${length} ${2 * Math.PI * 43 - length}`}
            strokeDashoffset={-offset} transform="rotate(-90 60 60)">
            <title>{`${m.label}: ${money(m.amount)}`}</title>
          </circle>;
          offset += length;
          return part;
        })}
        <text x="60" y="56" textAnchor="middle" fontSize="9" fill="#64748b">Total</text>
        <text x="60" y="70" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">
          {total >= 1000 ? `$${(total / 1000).toFixed(1)}k` : `$${Math.round(total)}`}
        </text>
      </svg>
    </div>
    <div className="ip-method-list">
      {values.map(m => <div key={m.key} className="ip-method">
        <span className="ip-method-name"><i style={{ background: m.color }} />{m.label}</span>
        <span className="ip-method-right"><strong>{total ? (m.amount / total * 100).toFixed(1) : "0.0"}%</strong>
          <small>{money(m.amount)}</small></span>
      </div>)}
    </div>
  </div>;
}
export default function DashboardNegocio() {
  const navigate = useNavigate();
  const [mes, setMes] = useState("todos");
  const [orden, setOrden] = useState("unidades");
  const [metodoSeleccionado, setMetodoSeleccionado] = useState("todos");
  const [estadisticas, setEstadisticas] = useState(null);
  const [resumen, setResumen] = useState(emptySummary);
  const [top, setTop] = useState([]);
  const [diarias, setDiarias] = useState([]);
  const [productos, setProductos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [topLoading, setTopLoading] = useState(true);
  const [error, setError] = useState("");
  const [topError, setTopError] = useState("");
  const [exportError, setExportError] = useState("");
  const [ultimasTransacciones, setUltimasTransacciones] = useState([]);
  const [alertasInventario, setAlertasInventario] = useState({ total_alertas: 0, agotados: 0, stock_bajo: 0, productos: [] });
  const [extraLoading, setExtraLoading] = useState(true);
  const [extraError, setExtraError] = useState("");
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) { setError("Inicia sesión para consultar tu negocio."); setLoading(false); return; }
    const controller = new AbortController();
    const config = {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      params: filtrosMes(mes),
      signal: controller.signal
    };
    setLoading(true);
    setError("");
    setEstadisticas(null);
    setResumen(emptySummary);
    setDiarias([]);
    setProductos([]);
    Promise.allSettled([
      axios.get(`${API_URL}/tienda/dashboard/estadisticas`, config),
      axios.get(`${API_URL}/tienda/dashboard/resumen`, config),
      axios.get(`${API_URL}/tienda/dashboard/ventas-diarias`, config),
      axios.get(`${API_URL}/tienda/dashboard/productos`, config)
    ]).then(results => {
      if (controller.signal.aborted) return;
      const [stats, summary, daily, prods] = results;
      if (stats.status === "fulfilled") setEstadisticas(stats.value.data);
      if (summary.status === "fulfilled") setResumen(summary.value.data || emptySummary);
      if (daily.status === "fulfilled") setDiarias(Array.isArray(daily.value.data) ? daily.value.data : []);
      if (prods.status === "fulfilled") setProductos(Array.isArray(prods.value.data) ? prods.value.data : []);
      const failures = results.map((r, i) => r.status === "rejected" ? ["estadísticas", "métodos de pago", "evolución diaria", "productos"][i] : null).filter(Boolean);
      if (failures.length) setError(`No se pudo cargar: ${failures.join(", ")}. Revisa la consola y Laravel.`);
      results.forEach(r => { if (r.status === "rejected") console.error("Dashboard API:", r.reason); });
      setLoading(false);
    });
    return () => controller.abort();
  }, [mes]);
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) { setTopLoading(false); return; }
    const controller = new AbortController();
    setTopLoading(true);
    setTopError("");
    setTop([]);
    axios.get(`${API_URL}/tienda/dashboard/top-productos`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      params: { ...filtrosMes(mes), orden },
      signal: controller.signal
    }).then(r => {
      if (!controller.signal.aborted) setTop(Array.isArray(r.data) ? r.data : []);
    }).catch(err => {
      if (!controller.signal.aborted) {
        setTopError("No se pudo cargar el ranking.");
        console.error("Top productos:", err);
      }
    }).finally(() => { if (!controller.signal.aborted) setTopLoading(false); });
    return () => controller.abort();
  }, [mes, orden]);
  // Datos adicionales del negocio; se actualizan al cambiar el mes.
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) { setExtraLoading(false); return; }
    const controller = new AbortController();
    const config = {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      params: filtrosMes(mes),
      signal: controller.signal
    };
    setExtraLoading(true);
    setExtraError("");
    Promise.allSettled([
      axios.get(`${API_URL}/tienda/dashboard/ultimas-transacciones`, config),
      axios.get(`${API_URL}/tienda/dashboard/alertas-inventario`, config)
    ]).then(([tx, inv]) => {
      if (controller.signal.aborted) return;
      if (tx.status === "fulfilled") {
        const payload = tx.value.data;
        setUltimasTransacciones(Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : []);
      } else {
        setUltimasTransacciones([]);
        console.error("Últimas transacciones:", tx.reason);
      }
      if (inv.status === "fulfilled") {
        const payload = inv.value.data;
        setAlertasInventario({
          total_alertas: Number(payload?.total_alertas ?? 0),
          agotados: Number(payload?.agotados ?? 0),
          stock_bajo: Number(payload?.stock_bajo ?? 0),
          productos: Array.isArray(payload) ? payload : Array.isArray(payload?.productos) ? payload.productos : Array.isArray(payload?.data) ? payload.data : []
        });
      } else {
        setAlertasInventario({ total_alertas: 0, agotados: 0, stock_bajo: 0, productos: [] });
        console.error("Alertas de inventario:", inv.reason);
      }
      if (tx.status === "rejected" || inv.status === "rejected")
        setExtraError("No se pudieron cargar algunas secciones adicionales. Comprueba sus rutas y respuestas en Laravel.");
      setExtraLoading(false);
    });
    return () => controller.abort();
  }, [mes]);
  const exportar = () => {
    setExportError("");
    if (loading || topLoading || error || topError || !estadisticas) {
      setExportError("Espera a que terminen de cargar los datos antes de exportar.");
      return;
    }
    try {
      const wb = XLSX.utils.book_new();
      const sheet = (name, rows) => XLSX.utils.book_append_sheet(
        wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ Mensaje: "Sin registros para el periodo" }]), name
      );
      sheet("Indicadores", [{
        Periodo: months.find(m => m[0] === mes)?.[1] || mes,
        Ingresos: toNumber(estadisticas.ingresos),
        Ventas: toNumber(estadisticas.ventas),
        Unidades_vendidas: toNumber(estadisticas.unidades),
        Ticket_promedio: toNumber(estadisticas.ticket_promedio)
      }]);
      sheet("Metodos_pago", methods.map(m => ({
        Metodo: m.label, Ingresos: toNumber(resumen[m.key])
      })));
      sheet("Top_productos", top.map(p => ({
        Producto: p.nombre,
        Unidades_vendidas: toNumber(p.unidades_vendidas),
        Ingresos: toNumber(p.ingresos)
      })));
      sheet("Ventas_diarias", diarias.map(d => ({
        Fecha: d.fecha,
        Metodo_pago: d.metodo_pago ?? "Sin desglose por método",
        Ingresos: toNumber(d.total)
      })));
      sheet("Filtro_metodo", [{
        Periodo: months.find(m => m[0] === mes)?.[1] || mes,
        Metodo_seleccionado: nombreMetodo,
        Ingresos_metodo: importeMetodo,
        Nota: "El QR generado no es ingreso hasta que el pago esté confirmado"
      }]);
      // Se exporta como catálogo, NO como unidades vendidas ni stock.
      sheet("Catalogo_productos", productos.map(p => ({
        Producto: p.name ?? p.nombre ?? "",
        Precio: toNumber(p.income ?? p.precio),
        Estado_producto: p.units ?? p.status ?? ""
      })));
      sheet("Transacciones", ultimasTransacciones.map(t => ({
        Fecha: t.fecha ?? t.fecha_movimiento ?? t.created_at ?? "",
        Concepto: t.concepto ?? t.descripcion ?? t.producto ?? "",
        Metodo: t.metodo_pago ?? t.metodo ?? "",
        Monto: toNumber(t.monto ?? t.total ?? t.importe),
        Estado: t.estado ?? t.status ?? ""
      })));
      sheet("Alertas_inventario", alertasInventario.productos.map(p => ({
        Producto: p.nombre ?? p.name ?? "",
        Existencias: p.stock ?? p.existencias ?? p.cantidad ?? p.unidades ?? "",
        Estado: p.estado ?? p.status ?? ""
      })));
      XLSX.writeFile(wb, `ImpulsaPay_Reporte_${mes}.xlsx`);
    } catch (e) {
      console.error("Exportación Excel:", e);
      setExportError("No se pudo generar el Excel. Revisa la consola.");
    }
  };
  const cards = [
    { title: "Ingresos del periodo", value: estadisticas ? money(estadisticas.ingresos) : "—", icon: FaChartLine, accent: "#3b82f6", note: "Ingresos del periodo" },
    { title: "Ventas realizadas", value: estadisticas ? number(estadisticas.ventas) : "—", icon: FaShoppingBag, accent: "#64748b", note: "Compras confirmadas" },
    { title: "Unidades vendidas", value: estadisticas ? number(estadisticas.unidades) : "—", icon: FaBoxes, accent: "#10b981", note: "Unidades en ventas" },
    { title: "Ticket promedio", value: estadisticas ? money(estadisticas.ticket_promedio) : "—", icon: FaReceipt, accent: "#f59e0b", note: "Promedio por compra" }
  ];
  const topMax = Math.max(1, ...top.map(p => toNumber(orden === "ingresos" ? p.ingresos : p.unidades_vendidas)));
  // La API ventas-diarias original devuelve {fecha,total}. Solo se puede filtrar
  // por método en la gráfica si Laravel también devuelve metodo_pago por fila.
  // Evitamos inventar ingresos diarios por método a partir de totales mensuales.
  const hayDetallePorMetodo = diarias.some(d => d.metodo_pago !== undefined && d.metodo_pago !== null);
  const filasGrafica = useMemo(() => {
    if (metodoSeleccionado === "todos") {
      const agrupado = new Map();
      diarias.forEach(d => {
        if (!d.fecha) return;
        agrupado.set(d.fecha, (agrupado.get(d.fecha) || 0) + toNumber(d.total));
      });
      return [...agrupado].map(([fecha, total]) => ({ fecha, total }));
    }
    if (!hayDetallePorMetodo) return [];
    const agrupado = new Map();
    diarias.filter(d => String(d.metodo_pago || "").trim().toLowerCase() === metodoSeleccionado)
      .forEach(d => {
        if (!d.fecha) return;
        agrupado.set(d.fecha, (agrupado.get(d.fecha) || 0) + toNumber(d.total));
      });
    return [...agrupado].map(([fecha, total]) => ({ fecha, total }));
  }, [diarias, metodoSeleccionado, hayDetallePorMetodo]);
  const importeMetodo = metodoSeleccionado === "todos"
    ? toNumber(resumen.total)
    : toNumber(resumen[metodoSeleccionado]);
  const nombreMetodo = metodoSeleccionado === "todos"
    ? "Todos los métodos"
    : methods.find(m => m.key === metodoSeleccionado)?.label || metodoSeleccionado;
  return <section className="ip-dashboard">
    <style>{`
      .ip-dashboard{--ink:#112344;--muted:#72839c;--line:#e7edf5;box-sizing:border-box;width:100%;min-width:0;min-height:100vh;background:#f7f9fd;padding:clamp(16px,2.5vw,32px);font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink)}
      .ip-dashboard *{box-sizing:border-box}
      .ip-content{max-width:1380px;margin:0 auto;min-width:0}
      .ip-head{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:20px}
      
.ip-head h1 {
  font-size: clamp(22px, 2vw, 27px);
  font-weight: 800;
  margin: 0;
  letter-spacing: -0.7px;
  color: #0e2a5a;
}

      .ip-sub{color:var(--muted);font-size:13px;margin:5px 0 0}
      .ip-actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
      .ip-select,.ip-export{min-height:39px;padding:9px 13px;border-radius:10px;font-size:12px;font-weight:650}
      .ip-select{background:white;border:1px solid var(--line);color:var(--ink);max-width:100%;cursor:pointer}
      .ip-export{background:#10264f;color:white;border:1px solid #10264f;display:flex;align-items:center;gap:8px;cursor:pointer}
      .ip-export:hover{background:#193b74}
      .ip-export:disabled{opacity:.5;cursor:not-allowed}
      .ip-alert{background:#fff7ed;color:#9a3412;border:1px solid #fed7aa;border-radius:10px;padding:10px 14px;font-size:12px;margin-bottom:14px}
      .ip-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:16px}
      .ip-card{background:white;border:1px solid var(--line);border-radius:16px;min-width:0;box-shadow:0 3px 16px rgba(15,35,70,.025)}
      .ip-metric{padding:17px 18px;min-height:120px}
      .ip-metric-top{display:flex;justify-content:space-between;align-items:center;gap:8px;color:#60728e;font-size:10px;font-weight:800;letter-spacing:.45px;text-transform:uppercase}
      .ip-icon{display:grid;place-items:center;width:31px;height:31px;border-radius:9px;flex-shrink:0}
      .ip-number{font-size:clamp(19px,1.8vw,25px);font-weight:800;letter-spacing:-.7px;margin:8px 0 3px;overflow-wrap:anywhere}
      .ip-note{font-size:11px;color:#94a3b8}
      .ip-panel{padding:20px 22px}
      .ip-panel-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}
      .ip-panel-title{font-size:13px;letter-spacing:.45px;font-weight:800;margin:0;color:#273d60}
      .ip-hint{font-size:11px;color:var(--muted)}
      .ip-chart{width:100%;height:225px;min-width:0}
      .ip-chart svg{width:100%;height:100%;display:block}
      .ip-one-point{font-size:11px;color:#64748b;text-align:center;margin-top:-6px}
      .ip-empty{min-height:190px;display:flex;align-items:center;justify-content:center;color:#71839c;text-align:center;font-size:13px}
      .ip-lower{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;margin-top:16px;align-items:stretch}
      .ip-lower>.ip-card{height:100%;min-height:325px}.ip-table-wrap{overflow-x:auto}
      .ip-table{width:100%;border-collapse:collapse;font-size:12px}
      .ip-table th{text-align:left;padding:11px 8px;color:#8b9bb1;font-size:10px;letter-spacing:.3px}
      .ip-table td{padding:13px 8px;border-top:1px solid #f0f3f8;vertical-align:middle}
      .ip-table th:last-child,.ip-table td:last-child{text-align:right}
      .ip-table th:nth-child(2),.ip-table td:nth-child(2){text-align:center}
      .ip-product-name{font-weight:700;max-width:250px}
      .ip-rank{color:#94a3b8;margin-right:8px}
      .ip-bar-track{height:4px;border-radius:4px;background:#edf2fa;margin-top:8px;overflow:hidden}
      .ip-bar{height:100%;background:#3b82f6;border-radius:4px}
      .ip-pay-layout{display:grid;grid-template-columns:minmax(120px,170px) minmax(0,1fr);gap:20px;align-items:center;min-height:230px}
      .ip-donut{max-width:170px;width:100%;margin:auto}
      .ip-donut svg{display:block;width:100%}
      .ip-method-list{min-width:0}
      .ip-method{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:9px 0;border-bottom:1px solid #f0f3f8;font-size:12px}
      .ip-method:last-child{border-bottom:0}
      .ip-method-name{display:flex;align-items:center;gap:8px;white-space:nowrap}
      .ip-method-name i{width:8px;height:8px;border-radius:50%;flex-shrink:0}
      .ip-method-right{text-align:right;display:flex;flex-direction:column;gap:3px}
      .ip-method-right small{font-size:10px;color:#94a3b8}
      .ip-chart-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
      .ip-chart-summary{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12px;color:#64748b;margin:0 0 8px}
      .ip-chart-summary strong{color:#10264f;font-size:17px}
      .ip-info{line-height:1.7;padding:24px;min-height:170px;display:block;text-align:center}
      .ip-info code{font-size:11px;background:#eff4fa;border-radius:4px;padding:2px 4px}
      .ip-qr-note{font-size:11px;color:#71839c;display:flex;align-items:center;gap:8px;margin:7px 0 0}
      .ip-explainer{margin-top:16px;background:#edf5ff;border:1px solid #dceafe;border-radius:14px;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;font-size:12px;color:#29466b}
      .ip-explainer p{margin:5px 0 0;line-height:1.5}
      .ip-help-button{border:1px solid #c8daf2;background:#fff;border-radius:9px;color:#244b80;font-weight:700;padding:9px 12px;cursor:pointer}
      .ip-example{flex-basis:100%;border-top:1px solid #dceafe;padding-top:9px}
      .ip-footer{font-size:11px;color:#94a3b8;margin-top:15px}
      .ip-extra-grid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:16px;margin-top:16px;align-items:stretch}
      .ip-extra-grid>.ip-card{min-width:0}
      .ip-extra-grid .ip-table td:nth-child(2),.ip-extra-grid .ip-table th:nth-child(2){text-align:left}
      .ip-status{display:inline-block;padding:5px 9px;border-radius:20px;background:#edf5ff;color:#244b80;font-size:11px;font-weight:700}
      .ip-extra-summary{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px}
      .ip-extra-chip{background:#f4f7fb;border:1px solid #e7edf5;padding:9px 12px;border-radius:10px;font-size:12px}
      @media(max-width:900px){.ip-extra-grid{grid-template-columns:1fr}}
      @media(max-width:1100px){.ip-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.ip-pay-layout{grid-template-columns:1fr}.ip-donut{max-width:130px}.ip-lower{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:760px){.ip-dashboard{padding:16px}.ip-lower{grid-template-columns:1fr}.ip-panel{padding:16px}.ip-chart{height:215px}.ip-pay-layout{grid-template-columns:130px minmax(0,1fr)}}
      @media(max-width:480px){.ip-metrics{gap:9px}.ip-metric{padding:13px;min-height:116px}.ip-number{font-size:18px}.ip-metric-top{font-size:9px}.ip-pay-layout{grid-template-columns:1fr}.ip-donut{max-width:150px}.ip-actions{width:100%}.ip-actions>*{flex:1}.ip-export{justify-content:center}}
    `}</style>
    <div className="ip-content">
      <header className="ip-head">
        <div>
          <h1>Panel de Control</h1>
          <p className="ip-sub">Indicadores y rendimiento de tu negocio · ImpulsaPay</p>
        </div>
        <div className="ip-actions">
          <select className="ip-select" aria-label="Filtrar por mes" value={mes} onChange={e => setMes(e.target.value)}>
            {months.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
          <button className="ip-export" onClick={exportar} disabled={loading || topLoading || !!error || !!topError || !estadisticas}>
            <FaFileDownload /> Exportar Excel
          </button>
        </div>
      </header>
      {error && <div className="ip-alert" role="alert"><FaExclamationCircle /> {error}</div>}
      {topError && <div className="ip-alert" role="alert">{topError}</div>}
      {exportError && <div className="ip-alert" role="alert">{exportError}</div>}
      <div className="ip-metrics">
        {cards.map(c => <div className="ip-card ip-metric" key={c.title}>
          <div className="ip-metric-top"><span>{c.title}</span><span className="ip-icon" style={{ color: c.accent, background: `${c.accent}12` }}><c.icon /></span></div>
          <div className="ip-number">{loading ? "Cargando…" : c.value}</div>
          <div className="ip-note">{c.note}</div>
        </div>)}
      </div>
      <section className="ip-card ip-panel">
        <div className="ip-panel-head">
          <h2 className="ip-panel-title">Evolución de ingresos</h2>
          <div className="ip-chart-actions">
            <span className="ip-hint">Por día</span>
            <select className="ip-select" aria-label="Filtrar ingresos por método de pago"
              value={metodoSeleccionado} onChange={e => setMetodoSeleccionado(e.target.value)}>
              <option value="todos">Todos los métodos</option>
              {methods.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
          </div>
        </div>
        {!loading && <div className="ip-chart-summary">
          <span>{nombreMetodo}</span>
          <strong>{money(importeMetodo)}</strong>
        </div>}
        {loading ? <div className="ip-empty">Cargando gráfica…</div> :
          metodoSeleccionado !== "todos" && !hayDetallePorMetodo ?
            <div className="ip-empty ip-info">El total de {nombreMetodo} se muestra arriba. Para graficar sus ingresos por día,
              Laravel debe devolver el campo <code>metodo_pago</code> en el endpoint <code>ventas-diarias</code>.
              No se muestran datos inventados.</div>
            : <LineChart rows={filasGrafica} />}
      </section>
      <div className="ip-lower">
        <section className="ip-card ip-panel">
          <div className="ip-panel-head">
            <h2 className="ip-panel-title">Top 5 de productos</h2>
            <select className="ip-select" aria-label="Ordenar productos" value={orden} onChange={e => setOrden(e.target.value)}>
              <option value="unidades">Más vendidos</option>
              <option value="ingresos">Más ingresos</option>
            </select>
          </div>
          {topLoading ? <div className="ip-empty">Cargando productos…</div> : top.length === 0 ?
            <div className="ip-empty">No hay productos vendidos en este periodo.</div> :
            <div className="ip-table-wrap"><table className="ip-table">
              <thead><tr><th>PRODUCTO</th><th>UNIDADES</th><th>INGRESOS</th></tr></thead>
              <tbody>{top.map((p, i) => <tr key={p.id ?? i}>
                <td><div className="ip-product-name"><span className="ip-rank">{i + 1}.</span>{p.nombre}</div>
                  <div className="ip-bar-track"><div className="ip-bar" style={{ width: `${100 * toNumber(orden === "ingresos" ? p.ingresos : p.unidades_vendidas) / topMax}%` }} /></div></td>
                <td>{number(p.unidades_vendidas)}</td><td>{money(p.ingresos)}</td>
              </tr>)}</tbody>
            </table></div>}
        </section>
        <section className="ip-card ip-panel">
          <div className="ip-panel-head"><h2 className="ip-panel-title">Métodos de pago</h2>
            <span className="ip-hint">Por método</span></div>
          {loading ? <div className="ip-empty">Cargando pagos…</div> : <Donut summary={resumen} />}
        </section>
      </div>
      <div className="ip-extra-grid">
        <section className="ip-card ip-panel">
          <div className="ip-panel-head"><h2 className="ip-panel-title">Últimas transacciones</h2><span className="ip-hint">Movimientos recientes</span></div>
          {extraLoading ? <div className="ip-empty">Cargando transacciones…</div> : !ultimasTransacciones.length ?
            <div className="ip-empty">No hay transacciones para mostrar.</div> :
            <div className="ip-table-wrap"><table className="ip-table">
              <thead><tr><th>FECHA</th><th>CONCEPTO</th><th>MÉTODO</th><th>ESTADO</th><th>MONTO</th></tr></thead>
              <tbody>{ultimasTransacciones.slice(0, 5).map((t, i) => <tr key={t.id ?? i}>
                <td>{String(t.fecha ?? t.fecha_movimiento ?? t.created_at ?? "—").slice(0, 16)}</td>
                <td>{t.concepto ?? t.descripcion ?? t.producto ?? "Venta"}</td>
                <td>{t.metodo_pago ?? t.metodo ?? "—"}</td>
                <td><span className="ip-status">{String(t.estado ?? t.status ?? "—")}</span></td>
                <td>{money(t.monto ?? t.total ?? t.importe)}</td>
              </tr>)}</tbody>
            </table></div>}
        </section>
        <section className="ip-card ip-panel">
          <div className="ip-panel-head"><h2 className="ip-panel-title">Alertas de inventario</h2><span className="ip-hint">Productos por revisar</span></div>
          <div className="ip-extra-summary">
            <span className="ip-extra-chip">Agotados: <strong>{number(alertasInventario.agotados)}</strong></span>
            <span className="ip-extra-chip">Stock bajo: <strong>{number(alertasInventario.stock_bajo)}</strong></span>
          </div>
          {extraLoading ? <div className="ip-empty">Cargando inventario…</div> : !alertasInventario.productos.length ?
            <div className="ip-empty">No hay alertas de productos para mostrar.</div> :
            <div className="ip-table-wrap"><table className="ip-table">
              <thead><tr><th>PRODUCTO</th><th>EXISTENCIAS</th><th>VER</th></tr></thead>
              <tbody>
                {alertasInventario.productos.slice(0, 6).map((p, i) => (
                  <tr key={p.id ?? i}>
                    <td
                      onClick={() => navigate("/Negocio/Productos")}
                      style={{ cursor: "pointer", fontWeight: "600" }}
                    >
                      {p.nombre ?? p.name ?? "Producto"}
                    </td>

                    <td>
                      {p.stock ?? p.existencias ?? p.cantidad ?? p.unidades ?? "—"}
                    </td>

                    <td>
                      <button
                        type="button"
                        className="ip-status"
                        onClick={() => navigate("/Negocio/Productos")}
                        style={{
                          cursor: "pointer",
                          border: "none",
                          fontFamily: "inherit"
                        }}
                      >
                        {p.estado ?? p.status ?? "Revisar"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>}
        </section>
      </div>
      {extraError && <div className="ip-alert" role="alert">{extraError}</div>}
    </div>
  </section>;
}
