
import React, { useState, useEffect } from "react";
import {
    FaSearch, FaTimes, FaCalendarAlt,
    FaDownload, FaChevronLeft, FaChevronRight,
    FaEye, FaArrowLeft
} from "react-icons/fa";
import axios from "axios";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

const API_BASE = import.meta.env.VITE_API_URL;
const API_URL = `${API_BASE}/movimientos`;
const token = localStorage.getItem("token");

export default function HistorialNegocio() {
    const [transacciones, setTransacciones] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [busqueda, setBusqueda] = useState("");
    const [fechaInicio, setFechaInicio] = useState("");
    const [fechaFin, setFechaFin] = useState("");
    const [paginaActual, setPaginaActual] = useState(1);

    const [movimientoSeleccionado, setMovimientoSeleccionado] = useState(null);
    const [detallesMovimiento, setDetallesMovimiento] = useState([]);
    const [cargandoDetalle, setCargandoDetalle] = useState(false);

    const registrosPorPagina = 8;

    // Obtener movimientos
    useEffect(() => {
        const fetchMovimientos = async () => {
            try {
                setCargando(true);

const response = await axios.get(API_URL, {
    params: {
        q: busqueda,
        desde: fechaInicio,
        hasta: fechaFin
    },
    headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`,
        Accept: "application/json"
    }
});

                setTransacciones(
                    Array.isArray(response.data) ? response.data : []
                );

                setPaginaActual(1);
            } catch (error) {
                console.error("Error cargando movimientos:", error);
                setTransacciones([]);
            } finally {
                setCargando(false);
            }
        };

        const timeoutId = setTimeout(fetchMovimientos, 500);

        return () => clearTimeout(timeoutId);
    }, [busqueda, fechaInicio, fechaFin]);

    // Consultar detalle de un movimiento
    const verDetalle = async (movimiento) => {
        try {
            setMovimientoSeleccionado(movimiento);
            setDetallesMovimiento([]);
            setCargandoDetalle(true);

const response = await axios.get(`${API_URL}/${movimiento.id}`, {
    headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`,
        Accept: "application/json"
    }
});
            setDetallesMovimiento(response.data.detalles || []);
        } catch (error) {
            console.error("Error consultando detalle:", error);
            setDetallesMovimiento([]);
        } finally {
            setCargandoDetalle(false);
        }
    };

    // Regresar al historial
    const cerrarDetalle = () => {
        setMovimientoSeleccionado(null);
        setDetallesMovimiento([]);
    };

    // Obtener nombre del estado
    const obtenerEstado = (status) => {
        switch (Number(status)) {
            case 1:
                return "Completado";
            case 2:
                return "Cancelado";
            case 0:
                return "Pendiente";
            default:
                return "Desconocido";
        }
    };

    // Paginación
    const ultimoIndice = paginaActual * registrosPorPagina;
    const primerIndice = ultimoIndice - registrosPorPagina;
    const registrosPagina = transacciones.slice(
        primerIndice,
        ultimoIndice
    );

    const totalPaginas = Math.ceil(
        transacciones.length / registrosPorPagina
    );

    // Exportar Excel
    const exportarExcel = () => {
        if (transacciones.length === 0) return;

        const datosExcel = transacciones.map(t => ({
            FECHA: t.fecha_movimiento
                ? new Date(t.fecha_movimiento).toLocaleString()
                : "",
            REFERENCIA: t.referencia_pago || "Sin referencia",
            "MONTO TOTAL": Number(t.monto_total || 0),
            COMISIÓN: Number(t.comision || 0),
            "MÉTODO DE PAGO": t.metodo_pago || "No especificado",
            ESTADO: obtenerEstado(t.status)
        }));

        const worksheet = XLSX.utils.json_to_sheet(datosExcel);
        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            "Historial"
        );

        const excelBuffer = XLSX.write(workbook, {
            bookType: "xlsx",
            type: "array"
        });

        const data = new Blob([excelBuffer], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8"
        });

        saveAs(data, "ImpulsaPay_Historial.xlsx");
    };

    return (
        <div style={containerStyle}>

            {/* VISTA DE DETALLE */}
            {movimientoSeleccionado ? (
                <>
                    <div style={headerStyle}>
                        <div>
                            <h2 style={titleStyle}>Detalle del movimiento</h2>
                            <p style={subtitleStyle}>
                                Referencia: {movimientoSeleccionado.referencia_pago || "Sin referencia"}
                            </p>
                        </div>

                        <button onClick={cerrarDetalle} style={btnVolverStyle}>
                            <FaArrowLeft size={12} />
                            Volver al historial
                        </button>
                    </div>

                    <div style={tableCardStyle}>
                        <div style={resumenDetalleStyle}>
                            <div>
                                <span style={labelDetalleStyle}>Fecha</span>
                                <strong>
                                    {movimientoSeleccionado.fecha_movimiento
                                        ? new Date(movimientoSeleccionado.fecha_movimiento).toLocaleString()
                                        : "No disponible"}
                                </strong>
                            </div>

                            <div>
                                <span style={labelDetalleStyle}>Monto total</span>
                                <strong>
                                    ${Number(movimientoSeleccionado.monto_total || 0).toLocaleString("es-MX", {
                                        minimumFractionDigits: 2
                                    })}
                                </strong>
                            </div>

                            <div>
                                <span style={labelDetalleStyle}>Método de pago</span>
                                <strong>
                                    {movimientoSeleccionado.metodo_pago || "No especificado"}
                                </strong>
                            </div>

                            <div>
                                <span style={labelDetalleStyle}>Estado</span>
                                <span style={statusBadge(movimientoSeleccionado.status)}>
                                    {obtenerEstado(movimientoSeleccionado.status)}
                                </span>
                            </div>
                        </div>

                        <h3 style={tituloProductosStyle}>Productos del movimiento</h3>

                        <table style={tableStyle}>
                            <thead>
                                <tr style={thRowStyle}>
                                    <th style={thStyle}>PRODUCTO</th>
                                    <th style={thStyle}>CANTIDAD</th>
                                    <th style={thStyle}>PRECIO UNITARIO</th>
                                    <th style={{ ...thStyle, textAlign: "right" }}>
                                        SUBTOTAL
                                    </th>
                                </tr>
                            </thead>

                            <tbody>
                                {cargandoDetalle ? (
                                    <tr>
                                        <td colSpan="4" style={loadingTd}>
                                            Cargando detalle...
                                        </td>
                                    </tr>
                                ) : detallesMovimiento.length > 0 ? (
                                    detallesMovimiento.map((detalle) => (
                                        <tr key={detalle.id} style={trStyle}>
                                            <td style={tdStyle}>
                                                <span style={referenceText}>
                                                    {detalle.producto || `Producto #${detalle.idproducto}`}
                                                </span>
                                            </td>

                                            <td style={tdStyle}>
                                                {detalle.cantidad}
                                            </td>

                                            <td style={tdStyle}>
                                                ${Number(detalle.precio_unitario || 0).toLocaleString("es-MX", {
                                                    minimumFractionDigits: 2
                                                })}
                                            </td>

                                            <td style={{ ...tdStyle, textAlign: "right" }}>
                                                <span style={amountText}>
                                                    ${Number(detalle.subtotal || 0).toLocaleString("es-MX", {
                                                        minimumFractionDigits: 2
                                                    })}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="4" style={loadingTd}>
                                            No se encontraron productos para este movimiento.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            ) : (
                <>
                    {/* ENCABEZADO */}
                    <div style={headerStyle}>
                        <div>
                            <h2 style={titleStyle}>Historial de Actividad</h2>
                            <p style={subtitleStyle}>
                                {transacciones.length} movimientos encontrados
                            </p>
                        </div>

                        <button
                            onClick={exportarExcel}
                            style={{
                                ...btnExportarStyle,
                                opacity: transacciones.length === 0 ? 0.5 : 1,
                                cursor: transacciones.length === 0 ? "not-allowed" : "pointer"
                            }}
                            disabled={transacciones.length === 0}
                        >
                            <FaDownload size={12} />
                            Exportar Reporte
                        </button>
                    </div>

                    <div style={tableCardStyle}>

                        {/* FILTROS */}
                        <div style={barraFiltrosStyle}>
                            <div style={contenedorBusqueda}>
                                <FaSearch style={{ color: "#94a3b8" }} size={14} />

                                <input
                                    value={busqueda}
                                    onChange={(e) => setBusqueda(e.target.value)}
                                    placeholder="Buscar por referencia..."
                                    style={inputBusquedaInner}
                                />
                            </div>

                            <div style={contenedorFiltrosFecha}>
                                <div style={contenedorFecha}>
                                    <FaCalendarAlt size={12} color="#94a3b8" />
                                    <input
                                        type="date"
                                        value={fechaInicio}
                                        onChange={(e) => setFechaInicio(e.target.value)}
                                        style={inputFechaStyle}
                                    />
                                </div>

                                <span style={{ color: "#cbd5e1" }}>—</span>

                                <div style={contenedorFecha}>
                                    <FaCalendarAlt size={12} color="#94a3b8" />
                                    <input
                                        type="date"
                                        value={fechaFin}
                                        onChange={(e) => setFechaFin(e.target.value)}
                                        style={inputFechaStyle}
                                    />
                                </div>

                                {(fechaInicio || fechaFin || busqueda) && (
                                    <button
                                        onClick={() => {
                                            setBusqueda("");
                                            setFechaInicio("");
                                            setFechaFin("");
                                        }}
                                        style={btnLimpiarStyle}
                                        title="Limpiar filtros"
                                    >
                                        <FaTimes />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* TABLA */}
                        <div style={{ overflowX: "auto" }}>
                            <table style={tableStyle}>
                                <thead>
                                    <tr style={thRowStyle}>
                                        <th style={thStyle}>FECHA</th>
                                        <th style={thStyle}>REFERENCIA DE PAGO</th>
                                        <th style={thStyle}>MONTO TOTAL</th>
                                        <th style={{ ...thStyle, textAlign: "right" }}>ESTADO</th>
                                        <th style={{ ...thStyle, textAlign: "center" }}>DETALLE</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {!cargando ? (
                                        registrosPagina.length > 0 ? (
                                            registrosPagina.map((item) => (
                                                <tr key={item.id} style={trStyle}>
                                                    <td style={tdStyle}>
                                                        <span style={dateText}>
                                                            {item.fecha_movimiento
                                                                ? new Date(item.fecha_movimiento).toLocaleDateString()
                                                                : "—"}
                                                        </span>
                                                    </td>

                                                    <td style={tdStyle}>
                                                        <div style={referenciaContainer}>
                                                            <div style={dotStyle} />
                                                            <span style={referenceText}>
                                                                {item.referencia_pago || "Sin referencia"}
                                                            </span>
                                                        </div>
                                                    </td>

                                                    <td style={tdStyle}>
                                                        <span style={amountText}>
                                                            ${Number(item.monto_total || 0).toLocaleString("es-MX", {
                                                                minimumFractionDigits: 2
                                                            })}
                                                        </span>
                                                    </td>

                                                    <td style={{ ...tdStyle, textAlign: "right" }}>
                                                        <span style={statusBadge(item.status)}>
                                                            {obtenerEstado(item.status)}
                                                        </span>
                                                    </td>

                                                    <td style={{ ...tdStyle, textAlign: "center" }}>
                                                        <button
                                                            onClick={() => verDetalle(item)}
                                                            style={btnDetalleStyle}
                                                            title="Ver detalle"
                                                        >
                                                            <FaEye size={13} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan="5" style={loadingTd}>
                                                    No se encontraron movimientos.
                                                </td>
                                            </tr>
                                        )
                                    ) : (
                                        <tr>
                                            <td colSpan="5" style={loadingTd}>
                                                Cargando historial...
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* PAGINACIÓN */}
                        {totalPaginas > 1 && (
                            <div style={estiloPaginacion}>
                                <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>
                                    Mostrando{" "}
                                    <span style={textoPaginacion}>
                                        {primerIndice + 1}
                                    </span>
                                    {" "}a{" "}
                                    <span style={textoPaginacion}>
                                        {Math.min(ultimoIndice, transacciones.length)}
                                    </span>
                                    {" "}de {transacciones.length}
                                </p>

                                <div style={{ display: "flex", gap: "8px" }}>
                                    <button
                                        onClick={() => setPaginaActual(p => Math.max(1, p - 1))}
                                        disabled={paginaActual === 1}
                                        style={estiloBtnPagina(paginaActual === 1)}
                                    >
                                        <FaChevronLeft fontSize="10px" />
                                    </button>

                                    {[...Array(totalPaginas)].map((_, i) => (
                                        <button
                                            key={i + 1}
                                            onClick={() => setPaginaActual(i + 1)}
                                            style={
                                                paginaActual === i + 1
                                                    ? estiloBtnPaginaActivo
                                                    : estiloBtnPagina(false)
                                            }
                                        >
                                            {i + 1}
                                        </button>
                                    ))}

                                    <button
                                        onClick={() => setPaginaActual(p => Math.min(totalPaginas, p + 1))}
                                        disabled={paginaActual === totalPaginas}
                                        style={estiloBtnPagina(paginaActual === totalPaginas)}
                                    >
                                        <FaChevronRight fontSize="10px" />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

// ESTILOS CLEAN

const containerStyle = {
    padding: "28px",
    background: "#f4f7fb",
    minHeight: "100vh",
    width: "100%",
    boxSizing: "border-box",
    fontFamily: "Arial, Helvetica, sans-serif"
};

const headerStyle = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "16px",
    marginBottom: "22px",
    flexWrap: "wrap"
};

const titleStyle = {
    margin: 0,
    color: "#0e2a5a",
    fontSize: "26px",
    fontWeight: "800",
    lineHeight: "1.2",
    letterSpacing: "-0.4px"
};

const subtitleStyle = {
    margin: "5px 0 0",
    color: "#7184a3",
    fontSize: "12px",
    fontWeight: "400"
};

const btnExportarStyle = {
    background: "#0e2a5a",
    color: "#ffffff",
    padding: "10px 16px",
    borderRadius: "9px",
    border: "none",
    cursor: "pointer",
    fontWeight: "600",
    fontSize: "12px",
    display: "flex",
    alignItems: "center",
    gap: "8px"
};

const btnVolverStyle = {
    ...btnExportarStyle,
    background: "#ffffff",
    color: "#0e2a5a",
    border: "1px solid #e2e8f0"
};

const tableCardStyle = {
    background: "white",
    borderRadius: "16px",
    border: "1px solid #e2e8f0",
    overflow: "hidden",
    boxShadow: "0 1px 3px rgba(0,0,0,0.02)"
};

const barraFiltrosStyle = {
    padding: "16px 24px",
    borderBottom: "1px solid #f1f5f9",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: "#ffffff",
    gap: "15px",
    flexWrap: "wrap"
};

const contenedorBusqueda = {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    background: "#f1f5f9",
    padding: "8px 16px",
    borderRadius: "10px",
    width: "320px",
    maxWidth: "100%",
    boxSizing: "border-box"
};

const inputBusquedaInner = {
    border: "none",
    background: "transparent",
    outline: "none",
    width: "100%",
    fontSize: "13px",
    color: "#1e293b"
};

const contenedorFiltrosFecha = {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    flexWrap: "wrap"
};

const contenedorFecha = {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    padding: "6px 12px",
    borderRadius: "8px"
};

const inputFechaStyle = {
    border: "none",
    outline: "none",
    fontSize: "12px",
    color: "#475569",
    cursor: "pointer"
};

const btnLimpiarStyle = {
    background: "#fee2e2",
    color: "#ef4444",
    border: "none",
    width: "30px",
    height: "30px",
    borderRadius: "8px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center"
};

const tableStyle = {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "650px"
};

const thRowStyle = { background: "#fcfcfc" };

const thStyle = {
    padding: "14px 24px",
    textAlign: "left",
    color: "#64748b",
    fontSize: "11px",
    fontWeight: "700",
    letterSpacing: "0.05em",
    textTransform: "uppercase",
    borderBottom: "1px solid #f1f5f9"
};

const trStyle = { borderBottom: "1px solid #f1f5f9" };
const tdStyle = { padding: "16px 24px" };

const dateText = {
    fontSize: "14px",
    fontWeight: "500",
    color: "#64748b"
};

const referenceText = {
    fontSize: "14px",
    fontWeight: "600",
    color: "#0f172a"
};

const amountText = {
    fontSize: "15px",
    fontWeight: "700",
    color: "#0f172a"
};

const dotStyle = {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    background: "#3b82f6"
};

const referenciaContainer = {
    display: "flex",
    alignItems: "center",
    gap: "10px"
};

const statusBadge = (status) => {
    const estados = {
        1: { fondo: "#ecfdf5", texto: "#065f46", borde: "#d1fae5" },
        0: { fondo: "#fffbeb", texto: "#b45309", borde: "#fef3c7" },
        2: { fondo: "#fef2f2", texto: "#b91c1c", borde: "#fecaca" }
    };

    const color = estados[Number(status)] || {
        fondo: "#f1f5f9",
        texto: "#475569",
        borde: "#e2e8f0"
    };

    return {
        padding: "4px 10px",
        borderRadius: "6px",
        fontSize: "11px",
        fontWeight: "700",
        background: color.fondo,
        color: color.texto,
        border: `1px solid ${color.borde}`
    };
};

const btnDetalleStyle = {
    background: "#eff6ff",
    color: "#2563eb",
    border: "1px solid #dbeafe",
    width: "32px",
    height: "32px",
    borderRadius: "8px",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center"
};

const loadingTd = {
    textAlign: "center",
    padding: "60px",
    color: "#64748b",
    fontSize: "14px"
};

const resumenDetalleStyle = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "20px",
    padding: "24px",
    borderBottom: "1px solid #f1f5f9"
};

const labelDetalleStyle = {
    display: "block",
    fontSize: "11px",
    color: "#64748b",
    marginBottom: "8px",
    textTransform: "uppercase",
    fontWeight: "700"
};

const tituloProductosStyle = {
    fontSize: "15px",
    color: "#0e2a5a",
    padding: "20px 24px 10px",
    margin: 0
};

const textoPaginacion = {
    fontWeight: "600",
    color: "#0f172a"
};

const estiloPaginacion = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "16px 24px",
    background: "#fcfcfc",
    gap: "12px",
    flexWrap: "wrap"
};

const estiloBtnPagina = (disabled) => ({
    width: "32px",
    height: "32px",
    borderRadius: "8px",
    border: "1px solid #e2e8f0",
    background: disabled ? "#f8fafc" : "white",
    color: disabled ? "#cbd5e1" : "#1e293b",
    cursor: disabled ? "not-allowed" : "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "600",
    transition: "all 0.2s"
});

const estiloBtnPaginaActivo = {
    width: "32px",
    height: "32px",
    borderRadius: "8px",
    border: "none",
    background: "#0f172a",
    color: "white",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "700"
};
