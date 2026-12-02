import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import axios from "axios";
import Swal from "sweetalert2";

import {
  FaHome,
  FaStore,
  FaChartBar,
  FaHeadset,
  FaSignOutAlt,
  FaClipboardList,
  FaSearch,
  FaEye,
  FaChevronLeft,
  FaChevronRight,
  FaSyncAlt,
} from "react-icons/fa";

const API_URL = import.meta.env.VITE_API_URL;

export default function HistorialApiKey() {
  const navigate = useNavigate();

  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [pagina, setPagina] = useState(1);
  const [ultimaPagina, setUltimaPagina] = useState(1);
  const [totalPedidos, setTotalPedidos] = useState(0);

  const [busqueda, setBusqueda] = useState("");
  const [status, setStatus] = useState("");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");

  const cargarHistorial = async (
    paginaActual = 1,
    filtros = {
      q: busqueda,
      status,
      fecha_inicio: fechaInicio,
      fecha_fin: fechaFin,
    }
  ) => {
    try {
      setCargando(true);

      console.log("========== CONSULTANDO HISTORIAL API KEY ==========");
      console.log("URL:", `${API_URL}/integraciones/historial`);
      console.log("PÁGINA SOLICITADA:", paginaActual);
      console.log("FILTROS:", filtros);

      const res = await axios.get(
        `${API_URL}/integraciones/historial`,
        {
          params: {
            page: paginaActual,
            q: filtros.q || undefined,
            status: filtros.status || undefined,
            fecha_inicio: filtros.fecha_inicio || undefined,
            fecha_fin: filtros.fecha_fin || undefined,
          },
        }
      );

      // ==========================================
      // DEBUG: RESPUESTA COMPLETA DEL BACKEND
      // ==========================================
      console.log("RESPUESTA COMPLETA DEL BACKEND:", res.data);

      console.log(
        "PEDIDOS RECIBIDOS:",
        res.data.pedidos?.data
      );

      console.log(
        "PRIMER PEDIDO RECIBIDO:",
        res.data.pedidos?.data?.[0]
      );

      console.log(
        "NOMBRE NEGOCIO EXTERNO:",
        res.data.pedidos?.data?.[0]?.nombre_negocio_externo
      );

      console.log(
        "ID NEGOCIO EXTERNO:",
        res.data.pedidos?.data?.[0]?.negocio_externo_id
      );

      console.log("===================================================");

      if (res.data.success) {
        const datos = res.data.pedidos;

        setPedidos(datos.data || []);
        setPagina(datos.current_page || 1);
        setUltimaPagina(datos.last_page || 1);
        setTotalPedidos(datos.total || 0);
      }
    } catch (error) {
      console.error("ERROR AL CONSULTAR HISTORIAL:", error);
      console.error("RESPUESTA DEL ERROR:", error.response?.data);

      Swal.fire({
        icon: "error",
        title: "Error",
        text:
          error.response?.data?.mensaje ||
          "No fue posible consultar el historial.",
        confirmButtonColor: "#0d2b5c",
      });
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarHistorial(1, {
      q: "",
      status: "",
      fecha_inicio: "",
      fecha_fin: "",
    });
  }, []);

  const buscarPedidos = () => {
    cargarHistorial(1, {
      q: busqueda,
      status,
      fecha_inicio: fechaInicio,
      fecha_fin: fechaFin,
    });
  };

  const limpiarFiltros = () => {
    setBusqueda("");
    setStatus("");
    setFechaInicio("");
    setFechaFin("");

    cargarHistorial(1, {
      q: "",
      status: "",
      fecha_inicio: "",
      fecha_fin: "",
    });
  };

  const cambiarPagina = (nuevaPagina) => {
    if (nuevaPagina >= 1 && nuevaPagina <= ultimaPagina) {
      cargarHistorial(nuevaPagina);
    }
  };

  const formatoMoneda = (cantidad) => {
    return new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
    }).format(Number(cantidad || 0));
  };

  const formatoFecha = (fecha) => {
    if (!fecha) return "Sin fecha";

    return new Date(fecha).toLocaleString("es-MX", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const obtenerEstado = (estado) => {
    switch (estado) {
      case "pagado":
        return {
          texto: "Pagado",
          fondo: "#ecfdf5",
          textoColor: "#065f46",
          borde: "#d1fae5",
        };

      case "pendiente":
        return {
          texto: "Pendiente",
          fondo: "#fffbeb",
          textoColor: "#b45309",
          borde: "#fef3c7",
        };

      case "cancelado":
        return {
          texto: "Cancelado",
          fondo: "#fef2f2",
          textoColor: "#b91c1c",
          borde: "#fecaca",
        };

      default:
        return {
          texto: estado || "Desconocido",
          fondo: "#f1f5f9",
          textoColor: "#475569",
          borde: "#e2e8f0",
        };
    }
  };

  const escaparHTML = (valor) => {
    return String(valor ?? "").replace(/[&<>"']/g, (caracter) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[caracter]
    );
  };

  const verDetalles = (pedido) => {
    console.log("========== DETALLE DEL PEDIDO ==========");
    console.log("PEDIDO COMPLETO:", pedido);
    console.log("NEGOCIO EXTERNO:", pedido.negocio_externo_id);
    console.log("NOMBRE NEGOCIO EXTERNO:", pedido.nombre_negocio_externo);
    console.log("PRODUCTOS:", pedido.detalles);
    console.log("========================================");

    const productos = pedido.detalles || [];

    const filas = productos.length
      ? productos
          .map(
            (producto) => `
              <tr>
                <td style="padding:12px 15px;border-bottom:1px solid #f1f5f9;text-align:left;">
                  <strong>${escaparHTML(producto.nombre_producto)}</strong>
                  <br>
                  <small style="color:#7184a3;">
                    ${escaparHTML(producto.referencia_producto)}
                  </small>
                </td>
                <td style="padding:12px 15px;text-align:center;border-bottom:1px solid #f1f5f9;">
                  ${escaparHTML(producto.cantidad)}
                </td>
                <td style="padding:12px 15px;text-align:right;border-bottom:1px solid #f1f5f9;">
                  ${formatoMoneda(producto.precio_unitario)}
                </td>
                <td style="padding:12px 15px;text-align:right;border-bottom:1px solid #f1f5f9;">
                  ${formatoMoneda(producto.subtotal)}
                </td>
              </tr>
            `
          )
          .join("")
      : `
          <tr>
            <td colspan="4" style="padding:20px;text-align:center;color:#64748b;">
              Sin productos registrados.
            </td>
          </tr>
        `;

    Swal.fire({
      title: `Pedido #${pedido.id}`,
      width: 850,
      confirmButtonText: "Cerrar",
      confirmButtonColor: "#0d2b5c",
      html: `
        <div style="text-align:left;font-size:14px;color:#334155;">

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px;margin-bottom:25px;">

            <div>
              <strong>Referencia externa</strong>
              <p>${escaparHTML(pedido.referencia_externa)}</p>
            </div>

            <div>
              <strong>Negocio externo</strong>
              <p>${escaparHTML(pedido.nombre_negocio_externo || pedido.negocio_externo_id)}</p>
            </div>

            <div>
              <strong>API KEY ID</strong>
              <p>${escaparHTML(pedido.api_key_negocio_id)}</p>
            </div>

            <div>
              <strong>Estado</strong>
              <p>${escaparHTML(pedido.status)}</p>
            </div>

            <div>
              <strong>Fecha</strong>
              <p>${formatoFecha(pedido.created_at)}</p>
            </div>

            <div>
              <strong>Stripe Payment Intent</strong>
              <p style="word-break:break-all;">
                ${escaparHTML(pedido.stripe_payment_intent || "Sin registrar")}
              </p>
            </div>

          </div>

          <h3 style="color:#0e2a5a;margin-bottom:15px;">
            Productos del pedido
          </h3>

          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:13px;min-width:550px;">
              <thead>
                <tr style="background:#f8fafc;">
                  <th style="padding:13px 15px;text-align:left;color:#64748b;">PRODUCTO</th>
                  <th style="padding:13px 15px;text-align:center;color:#64748b;">CANTIDAD</th>
                  <th style="padding:13px 15px;text-align:right;color:#64748b;">PRECIO</th>
                  <th style="padding:13px 15px;text-align:right;color:#64748b;">SUBTOTAL</th>
                </tr>
              </thead>
              <tbody>
                ${filas}
              </tbody>
            </table>
          </div>

          <div style="text-align:right;margin-top:22px;font-size:19px;color:#0e2a5a;">
            <strong>Total: ${formatoMoneda(pedido.monto)}</strong>
          </div>

        </div>
      `,
    });
  };

  const estilos = {
    filtros: {
      display: "flex",
      flexWrap: "wrap",
      gap: "14px",
      alignItems: "end",
      background: "#fff",
      padding: "20px 24px",
      borderRadius: "12px",
      marginBottom: "20px",
      boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
      border: "1px solid #e2e8f0",
      width: "100%",
      boxSizing: "border-box",
    },

    campo: {
      display: "flex",
      flexDirection: "column",
      gap: "8px",
      flex: "1 1 170px",
      minWidth: "150px",
    },

    label: {
      color: "#64748b",
      fontSize: "12px",
      fontWeight: "700",
    },

    input: {
      width: "100%",
      boxSizing: "border-box",
      padding: "11px 12px",
      border: "1px solid #e2e8f0",
      borderRadius: "8px",
      outline: "none",
      fontSize: "13px",
      color: "#334155",
      background: "#fff",
    },

    boton: {
      border: "none",
      borderRadius: "8px",
      padding: "11px 15px",
      cursor: "pointer",
      color: "#fff",
      background: "#0e2a5a",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: "8px",
      whiteSpace: "nowrap",
      fontSize: "12px",
      fontWeight: "600",
      minHeight: "38px",
    },

    tabla: {
      width: "100%",
      minWidth: "1100px",
      borderCollapse: "collapse",
      tableLayout: "auto",
    },

    th: {
      padding: "16px 20px",
      background: "#fcfcfc",
      color: "#64748b",
      textAlign: "left",
      fontSize: "11px",
      fontWeight: "700",
      letterSpacing: "0.05em",
      whiteSpace: "nowrap",
      borderBottom: "1px solid #f1f5f9",
    },

    td: {
      padding: "18px 20px",
      borderBottom: "1px solid #f1f5f9",
      fontSize: "13px",
      color: "#334155",
      verticalAlign: "middle",
      whiteSpace: "nowrap",
    },
  };

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div>
          <div className="admin-logo-container">
            <img
              src="/impulsaPay.jpg"
              alt="ImpulsaPay Logo"
              className="admin-logo"
            />
          </div>

          <ul className="sidebar-menu">
            <li
              className="active"
              onClick={() => navigate("/admin/dashboard")}
            >
              <FaHome /> Dashboard
            </li>
            <li className="active">
              <FaClipboardList /> Historial API KEY
            </li>

            <li onClick={() => navigate("/administrador")}>
              <FaStore /> Gestión Negocios
            </li>

            <li>
              <FaChartBar /> Reportes globales
            </li>

            <li>
              <FaHeadset /> Soporte
            </li>

            <li>
              <FaHeadset /> Roles y permisos
            </li>
          </ul>
        </div>

        <div className="logout">
          <FaSignOutAlt /> Cerrar sesión
        </div>
      </aside>

      <div
        className="admin-main"
        style={{
          minWidth: 0,
          flex: "1 1 0%",
          width: 0,
          maxWidth: "100%",
        }}
      >
        <header className="header-wrapper">
          <div className="header-left">
            <h1>Historial API KEY</h1>
            <p>Administración de pedidos externos de ImpulsaPay</p>
          </div>
        </header>

        <main
          className="admin-dashboard"
          style={{
            display: "block",
            minWidth: 0,
            width: "100%",
            maxWidth: "100%",
            boxSizing: "border-box",
          }}
        >
          {/* RESUMEN */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
              marginBottom: "22px",
              width: "100%",
            }}
          >
            <div
              className="form-card"
              style={{
                padding: "22px",
                display: "block",
                boxSizing: "border-box",
                minWidth: 0,
              }}
            >
              <p style={{ color: "#7184a3", fontSize: "13px", margin: 0 }}>
                Total de pedidos
              </p>
              <h2
                style={{
                  color: "#0e2a5a",
                  fontSize: "27px",
                  margin: "8px 0 0",
                }}
              >
                {totalPedidos}
              </h2>
            </div>

            <div
              className="form-card"
              style={{
                padding: "22px",
                display: "block",
                boxSizing: "border-box",
                minWidth: 0,
              }}
            >
              <p style={{ color: "#7184a3", fontSize: "13px", margin: 0 }}>
                Pedidos en esta página
              </p>
              <h2
                style={{
                  color: "#0e2a5a",
                  fontSize: "27px",
                  margin: "8px 0 0",
                }}
              >
                {pedidos.length}
              </h2>
            </div>
          </div>

          {/* FILTROS */}
          <div style={estilos.filtros}>
            <div style={estilos.campo}>
              <label style={estilos.label}>Buscar referencia</label>
              <input
                style={estilos.input}
                type="text"
                placeholder="Ej. prueba-001"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") buscarPedidos();
                }}
              />
            </div>

            <div style={estilos.campo}>
              <label style={estilos.label}>Estado del pago</label>
              <select
                style={estilos.input}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">Todos los estados</option>
                <option value="pendiente">Pendiente</option>
                <option value="pagado">Pagado</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </div>

            <div style={estilos.campo}>
              <label style={estilos.label}>Fecha inicial</label>
              <input
                style={estilos.input}
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
              />
            </div>

            <div style={estilos.campo}>
              <label style={estilos.label}>Fecha final</label>
              <input
                style={estilos.input}
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
              />
            </div>

            <button style={estilos.boton} onClick={buscarPedidos}>
              <FaSearch /> Buscar
            </button>

            <button
              style={{ ...estilos.boton, background: "#64748b" }}
              onClick={limpiarFiltros}
            >
              Limpiar
            </button>

            <button
              style={{ ...estilos.boton, background: "#15803d" }}
              onClick={() => cargarHistorial(pagina)}
            >
              <FaSyncAlt /> Actualizar
            </button>
          </div>

          {/* TABLA */}
          <div
            style={{
              background: "#fff",
              borderRadius: "16px",
              border: "1px solid #e2e8f0",
              boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
              width: "100%",
              maxWidth: "100%",
              minWidth: 0,
              overflow: "hidden",
              boxSizing: "border-box",
            }}
          >
            <div
              style={{
                padding: "22px 24px",
                borderBottom: "1px solid #f1f5f9",
              }}
            >
              <h2
                style={{
                  margin: 0,
                  color: "#0e2a5a",
                  fontSize: "19px",
                  fontWeight: "800",
                }}
              >
                Pedidos externos
              </h2>
              <p
                style={{
                  color: "#7184a3",
                  fontSize: "12px",
                  margin: "6px 0 0",
                }}
              >
                Registro de operaciones creadas mediante API KEY
              </p>
            </div>

            <div
              style={{
                display: "block",
                width: "100%",
                maxWidth: "100%",
                overflowX: "auto",
                overflowY: "hidden",
                WebkitOverflowScrolling: "touch",
              }}
            >
              <table style={estilos.tabla}>
                <thead>
                  <tr>
                    <th style={estilos.th}>ID</th>
                    <th style={estilos.th}>API KEY ID</th>
                    <th style={estilos.th}>NEGOCIO EXTERNO</th>
                    <th style={estilos.th}>REFERENCIA EXTERNA</th>
                    <th style={estilos.th}>PRODUCTOS</th>
                    <th style={estilos.th}>MONTO TOTAL</th>
                    <th style={estilos.th}>ESTADO</th>
                    <th style={estilos.th}>FECHA</th>
                    <th style={{ ...estilos.th, textAlign: "center" }}>
                      DETALLE
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {cargando ? (
                    <tr>
                      <td
                        colSpan="9"
                        style={{
                          ...estilos.td,
                          textAlign: "center",
                          padding: "55px",
                          color: "#64748b",
                        }}
                      >
                        Cargando historial...
                      </td>
                    </tr>
                  ) : pedidos.length === 0 ? (
                    <tr>
                      <td
                        colSpan="9"
                        style={{
                          ...estilos.td,
                          textAlign: "center",
                          padding: "55px",
                          color: "#64748b",
                        }}
                      >
                        No se encontraron pedidos.
                      </td>
                    </tr>
                  ) : (
                    pedidos.map((pedido) => {
                      // =================================
                      // DEBUG: DATOS DE CADA FILA
                      // =================================
                      console.log("PEDIDO MOSTRADO EN TABLA:", pedido);
                      console.log("ID PEDIDO:", pedido.id);
                      console.log("NEGOCIO EXTERNO:", pedido.negocio_externo_id);
                      console.log("NOMBRE API KEY:", pedido.nombre_negocio_externo);
                      console.log("DETALLES:", pedido.detalles);
                      // =================================

                      const estado = obtenerEstado(pedido.status);

                      return (
                        <tr key={pedido.id}>
                          <td style={estilos.td}>
                            <span
                              style={{
                                color: "#64748b",
                                fontWeight: "600",
                              }}
                            >
                              #{pedido.id}
                            </span>
                          </td>

                          <td style={estilos.td}>
                            {pedido.api_key_negocio_id}
                          </td>

                          <td style={estilos.td}>
                            {pedido.nombre_negocio_externo || pedido.negocio_externo_id}
                          </td>

                          <td style={estilos.td}>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                minWidth: "160px",
                              }}
                            >
                              <div
                                style={{
                                  width: "7px",
                                  height: "7px",
                                  minWidth: "7px",
                                  borderRadius: "50%",
                                  background: "#3b82f6",
                                }}
                              />
                              <span
                                style={{
                                  color: "#0f172a",
                                  fontWeight: "600",
                                  fontSize: "13px",
                                }}
                              >
                                {pedido.referencia_externa || "Sin referencia"}
                              </span>
                            </div>
                          </td>

                          <td style={estilos.td}>
                            <span
                              style={{
                                background: "#f1f5f9",
                                color: "#475569",
                                padding: "5px 10px",
                                borderRadius: "7px",
                                fontSize: "12px",
                                fontWeight: "700",
                              }}
                            >
                              {pedido.detalles?.length || 0}
                            </span>
                          </td>

                          <td style={estilos.td}>
                            <span
                              style={{
                                color: "#0f172a",
                                fontSize: "14px",
                                fontWeight: "700",
                              }}
                            >
                              {formatoMoneda(pedido.monto)}
                            </span>
                          </td>

                          <td style={estilos.td}>
                            <span
                              style={{
                                background: estado.fondo,
                                color: estado.textoColor,
                                border: `1px solid ${estado.borde}`,
                                padding: "5px 11px",
                                borderRadius: "7px",
                                fontSize: "11px",
                                fontWeight: "700",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {estado.texto}
                            </span>
                          </td>

                          <td style={estilos.td}>
                            <span
                              style={{
                                color: "#64748b",
                                fontSize: "13px",
                                fontWeight: "500",
                              }}
                            >
                              {formatoFecha(pedido.created_at)}
                            </span>
                          </td>

                          <td
                            style={{
                              ...estilos.td,
                              textAlign: "center",
                            }}
                          >
                            <button
                              onClick={() => verDetalles(pedido)}
                              title="Ver detalle"
                              style={{
                                background: "#eff6ff",
                                color: "#2563eb",
                                border: "1px solid #dbeafe",
                                width: "35px",
                                height: "35px",
                                borderRadius: "8px",
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <FaEye size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* PAGINACIÓN */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "14px",
                padding: "18px 24px",
                borderTop: "1px solid #f1f5f9",
                background: "#fcfcfc",
              }}
            >
              <span
                style={{
                  color: "#64748b",
                  fontSize: "13px",
                }}
              >
                Página{" "}
                <strong style={{ color: "#0f172a" }}>{pagina}</strong> de{" "}
                <strong style={{ color: "#0f172a" }}>{ultimaPagina}</strong>
                {" | "}
                {totalPedidos} pedidos
              </span>

              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  style={{
                    ...estilos.boton,
                    background: pagina <= 1 ? "#f1f5f9" : "#fff",
                    color: pagina <= 1 ? "#cbd5e1" : "#1e293b",
                    border: "1px solid #e2e8f0",
                    cursor: pagina <= 1 ? "not-allowed" : "pointer",
                  }}
                  disabled={pagina <= 1 || cargando}
                  onClick={() => cambiarPagina(pagina - 1)}
                >
                  <FaChevronLeft /> Anterior
                </button>

                <button
                  style={{
                    ...estilos.boton,
                    background:
                      pagina >= ultimaPagina ? "#f1f5f9" : "#0e2a5a",
                    color: pagina >= ultimaPagina ? "#cbd5e1" : "#fff",
                    border:
                      pagina >= ultimaPagina
                        ? "1px solid #e2e8f0"
                        : "1px solid #0e2a5a",
                    cursor:
                      pagina >= ultimaPagina ? "not-allowed" : "pointer",
                  }}
                  disabled={pagina >= ultimaPagina || cargando}
                  onClick={() => cambiarPagina(pagina + 1)}
                >
                  Siguiente <FaChevronRight />
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}