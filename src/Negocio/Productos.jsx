
import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  FaPlus, FaTrash, FaEdit, FaExclamationTriangle,
  FaChevronLeft, FaChevronRight, FaBoxOpen, FaWarehouse,
  FaExclamationCircle, FaTools, FaTimesCircle, FaBell
} from "react-icons/fa";

export default function ProductosNegocio() {

  // ESTADOS
  const [productos, setProductos] = useState([]);
  const [marcas, setMarcas] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [productoAEliminar, setProductoAEliminar] = useState(null);
  const [editandoId, setEditandoId] = useState(null);
  const [paginaActual, setPaginaActual] = useState(1);
  const [busqueda, setBusqueda] = useState("");

  // ESTADOS PARA LAS ALERTAS DE REORDEN
  const [alertasReorden, setAlertasReorden] = useState([]);
  const [showModalAlertas, setShowModalAlertas] = useState(false);

  // ESTADOS DE SUSCRIPCIÓN
  const [planActivo, setPlanActivo] = useState("");
  const [suscripcionCargada, setSuscripcionCargada] = useState(false);

  // IDENTIFICAR PLAN ACTIVO
  const esBasico = planActivo === "basico";
  const esEstandar = planActivo === "estandar";
  const esPremium = planActivo === "premium";

  // LÍMITE DE PRODUCTOS
  const limiteProductos = esBasico ? 75 : Infinity;

  const puedeAgregarProducto =
    suscripcionCargada && productos.length < limiteProductos;

  const registrosPorPagina = 7;

  const API_BASE = import.meta.env.VITE_API_URL;
  const API_URL = `${API_BASE}/productos`;
  const MARCAS_URL = `${API_BASE}/marcas`;
  const ALERTAS_URL = `${API_BASE}/inventario/alertas`;

  const getAuthHeader = () => ({
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token")}`,
      "Content-Type": "application/json"
    }
  });

  // =====================================================
  // CARGAR PRODUCTOS Y MARCAS
  // =====================================================
  const fetchData = async () => {
    try {
      const [resProd, resMarcas] = await Promise.all([
        axios.get(API_URL, getAuthHeader()),
        axios.get(MARCAS_URL, getAuthHeader())
      ]);

      setProductos(resProd.data || []);
      setMarcas(resMarcas.data || []);

    } catch (err) {
      console.error("ERROR AL CARGAR PRODUCTOS:", err);
    }
  };

  // =====================================================
  // CARGAR ALERTAS DE INVENTARIO
  // =====================================================
  const fetchAlertas = async () => {
    try {
      const res = await axios.get(
        ALERTAS_URL,
        getAuthHeader()
      );

      setAlertasReorden(res.data.alertas || []);

    } catch (err) {
      console.error("ERROR AL CARGAR ALERTAS DE REORDEN:", err);
    }
  };

  // =====================================================
  // CONSULTAR SUSCRIPCIÓN ACTIVA
  // =====================================================
  const fetchSuscripcion = async () => {
    try {
      const res = await axios.get(
        `${API_BASE}/negocio/suscripcion`,
        getAuthHeader()
      );

      const suscripcion = res.data?.suscripcion;
      const vigente = res.data?.vigente === true;

      const nombrePlan = String(
        suscripcion?.nombre || ""
      ).trim().toLowerCase();

      if (vigente) {
        setPlanActivo(nombrePlan);

        // Las alertas solamente están disponibles en Premium.
        if (nombrePlan === "premium") {
          await fetchAlertas();
        } else {
          setAlertasReorden([]);
        }

      } else {
        setPlanActivo("");
        setAlertasReorden([]);
      }

    } catch (err) {
      console.error("ERROR AL CONSULTAR SUSCRIPCIÓN:", err);
      setPlanActivo("");
      setAlertasReorden([]);

    } finally {
      setSuscripcionCargada(true);
    }
  };

  // =====================================================
  // CARGA INICIAL
  // =====================================================
  useEffect(() => {
    fetchData();
    fetchSuscripcion();
  }, []);

  // =====================================================
  // FILTRADO POR BÚSQUEDA
  // =====================================================
  const productosFiltrados = productos.filter(item => {
    const marcaProducto = marcas.find(
      m => String(m.id) === String(item.idmarca)
    )?.nombre || "";

    const texto = `${item.nombre} ${marcaProducto} ${item.tipoProducto}`.toLowerCase();

    return texto.includes(busqueda.toLowerCase());
  });

  // =====================================================
  // LÓGICA DE PAGINACIÓN
  // =====================================================
  const ultimoIndice = paginaActual * registrosPorPagina;
  const primerIndice = ultimoIndice - registrosPorPagina;

  const registrosPagina = productosFiltrados.slice(
    primerIndice,
    ultimoIndice
  );

  const totalPaginas = Math.ceil(
    productosFiltrados.length / registrosPorPagina
  );

  // =====================================================
  // MÉTRICAS
  // =====================================================
  const totalProductos = productos.length;

  const stockBajoCount = productos.filter(
    p => p.inventario?.estado === "Bajo"
  ).length;

  const enProduccionCount = productos.reduce(
    (acc, p) => acc + (p.inventario?.en_produccion || 0),
    0
  );

  const agotarCount = productos.filter(
    p => p.inventario?.estado === "Agotado"
  ).length;

  // =====================================================
  // GUARDAR PRODUCTO
  // =====================================================
  const handleGuardar = async (e) => {
    e.preventDefault();

    if (!suscripcionCargada) {
      alert("Espera mientras se verifica tu suscripción.");
      return;
    }

    // Validar límite de la Prueba Gratuita.
    if (
      !editandoId &&
      esBasico &&
      productos.length >= 75
    ) {
      alert(
        "Has alcanzado el límite de 75 productos de la Prueba Gratuita. Cambia al plan Estándar o Premium para registrar productos ilimitados."
      );
      return;
    }

    const formData = new FormData(e.target);

    const datos = {
      nombre: formData.get("nombre"),
      idmarca: parseInt(formData.get("idmarca")),
      tipoProducto: formData.get("tipoProducto"),
      precio: parseFloat(formData.get("precio")),
      stock: parseInt(formData.get("stock") || 0)
    };

    // El punto de reorden está disponible en Estándar y Premium.
    if (!esBasico) {
      datos.stock_minimo = parseInt(
        formData.get("stock_minimo") || 10
      );
    }

    try {
      if (editandoId) {
        await axios.put(
          `${API_URL}/${editandoId}`,
          datos,
          getAuthHeader()
        );

      } else {
        await axios.post(
          API_URL,
          datos,
          getAuthHeader()
        );
      }

      await fetchData();

      // Actualizar alertas solamente en Premium.
      if (esPremium) {
        await fetchAlertas();
      }

      cerrarModal();

    } catch (err) {
      console.error("ERROR AL GUARDAR PRODUCTO:", err);

      const mensaje =
        err.response?.data?.error ||
        err.response?.data?.message ||
        "Error al procesar la solicitud";

      alert(mensaje);
    }
  };

  // =====================================================
  // ELIMINAR PRODUCTO
  // =====================================================
  const ejecutarEliminacion = async () => {
    try {
      await axios.delete(
        `${API_URL}/${productoAEliminar.id}`,
        getAuthHeader()
      );

      await fetchData();

      if (esPremium) {
        await fetchAlertas();
      }

      setShowDeleteModal(false);
      setProductoAEliminar(null);

    } catch (err) {
      console.error("ERROR AL ELIMINAR PRODUCTO:", err);

      const mensaje =
        err.response?.data?.error ||
        "Error al eliminar el producto";

      alert(mensaje);
    }
  };

  // =====================================================
  // CERRAR MODAL
  // =====================================================
  const cerrarModal = () => {
    setShowModal(false);
    setEditandoId(null);
  };

  const productoActual = editandoId
    ? productos.find(p => p.id === editandoId)
    : null;

  return (
    <div style={containerStyle}>

      {/* HEADER */}
      <div style={headerStyle}>
        <div>
          <h2 style={titleStyle}>Inventario</h2>
          <p style={subtitleStyle}>
            Administra tus productos y controla el inventario de tu negocio.
          </p>
        </div>

        {/* CONTENEDOR DERECHO */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "12px"
        }}>

          {/* CAMPANA DE ALERTAS: EXCLUSIVA PREMIUM */}
          {esPremium && (
            <div
              onClick={() => setShowModalAlertas(true)}
              style={{
                position: "relative",
                cursor: "pointer",
                background: "white",
                padding: "10px 12px",
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
              title="Ver productos que necesitan reorden"
            >
              <FaBell size={16} color="#0f172a" />

              {alertasReorden.length > 0 && (
                <span style={{
                  position: "absolute",
                  top: "-5px",
                  right: "-5px",
                  background: "#ef4444",
                  color: "white",
                  fontSize: "10px",
                  fontWeight: "700",
                  borderRadius: "50%",
                  padding: "2px 6px"
                }}>
                  {alertasReorden.length}
                </span>
              )}
            </div>
          )}

          {/* NUEVO PRODUCTO */}
          <button
            onClick={() => {
              if (!suscripcionCargada) {
                alert("Verificando suscripción...");
                return;
              }

              if (!puedeAgregarProducto) {
                alert(
                  "Has alcanzado el límite de 75 productos de la Prueba Gratuita. Cambia a Estándar o Premium para continuar."
                );
                return;
              }

              setShowModal(true);
            }}
            disabled={
              !suscripcionCargada ||
              !puedeAgregarProducto
            }
            style={{
              ...btnPlusStyle,
              opacity:
                !suscripcionCargada || !puedeAgregarProducto
                  ? 0.5
                  : 1,
              cursor:
                !suscripcionCargada || !puedeAgregarProducto
                  ? "not-allowed"
                  : "pointer"
            }}
          >
            <FaPlus size={12} /> Nuevo Producto
          </button>
        </div>
      </div>

      {/* INFORMACIÓN DEL PLAN */}
      {suscripcionCargada && (
        <div style={{
          marginBottom: "18px",
          padding: "12px 16px",
          background: "white",
          border: "1px solid #e2e8f0",
          borderRadius: "10px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px"
        }}>
          <span style={{
            fontSize: "13px",
            color: "#475569",
            fontWeight: "600"
          }}>
            Plan activo: {
              esBasico
                ? "Prueba Gratuita"
                : esEstandar
                  ? "Estándar"
                  : esPremium
                    ? "Premium"
                    : "Sin suscripción activa"
            }
          </span>

          {esBasico && (
            <span style={{
              fontSize: "12px",
              color: productos.length >= 75 ? "#dc2626" : "#64748b",
              fontWeight: "600"
            }}>
              Productos: {productos.length} / 75
            </span>
          )}

          {(esEstandar || esPremium) && (
            <span style={{
              fontSize: "12px",
              color: "#15803d",
              fontWeight: "600"
            }}>
              Productos ilimitados
            </span>
          )}
        </div>
      )}

      {/* TARJETAS DE MÉTRICAS */}
      <div style={cardsContainer}>

        <div style={cardStyle}>
          <div style={{
            ...iconBox,
            background: "#e0f2fe",
            color: "#33657e"
          }}>
            <FaBoxOpen size={20} />
          </div>

          <div>
            <span style={cardTitle}>Productos</span>
            <h3 style={cardValue}>{totalProductos}</h3>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{
            ...iconBox,
            background: "#fef3c7",
            color: "#d96506"
          }}>
            <FaExclamationTriangle size={20} />
          </div>

          <div>
            <span style={cardTitle}>Stock Bajo</span>
            <h3 style={cardValue}>{stockBajoCount}</h3>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{
            ...iconBox,
            background: "#ede9fe",
            color: "#1f4b96"
          }}>
            <FaTools size={20} />
          </div>

          <div>
            <span style={cardTitle}>En Producción</span>
            <h3 style={cardValue}>{enProduccionCount}</h3>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{
            ...iconBox,
            background: "#fee2e2",
            color: "#dc2626"
          }}>
            <FaTimesCircle size={20} />
          </div>

          <div>
            <span style={cardTitle}>Agotados</span>
            <h3 style={cardValue}>{agotarCount}</h3>
          </div>
        </div>

      </div>

      {/* BUSCADOR */}
      <div style={{
        marginBottom: "20px",
        display: "flex",
        justifyContent: "flex-end"
      }}>
        <input
          type="text"
          placeholder="Buscar producto o marca..."
          value={busqueda}
          onChange={(e) => {
            setBusqueda(e.target.value);
            setPaginaActual(1);
          }}
          style={searchInputStyle}
        />
      </div>

      {/* TABLA */}
      <div style={tableCardStyle}>
        <table style={tableStyle}>
          <thead>
            <tr style={thRowStyle}>
              <th style={thStyle}>PRODUCTO</th>
              <th style={thStyle}>VARIEDAD</th>
              <th style={thStyle}>STOCK ACTUAL</th>
              <th style={thStyle}>PUNTO REORDEN</th>
              <th style={thStyle}>ESTADO</th>
              <th style={thStyle}>PRECIO</th>
              <th style={{
                ...thStyle,
                textAlign: "right"
              }}>
                ACCIONES
              </th>
            </tr>
          </thead>

          <tbody>
            {registrosPagina.length > 0 ? (
              registrosPagina.map((item) => {

                const marcaProducto = marcas.find(
                  m => String(m.id) === String(item.idmarca)
                );

                const stock = item.inventario?.stock ?? 0;

                const stockMinimo =
                  item.inventario?.stock_minimo ?? 10;

                const estado =
                  item.inventario?.estado ||
                  (
                    stock === 0
                      ? "Agotado"
                      : stock <= stockMinimo
                        ? "Bajo"
                        : "Disponible"
                  );

                const estadoBadgeStyle = {
                  padding: "4px 10px",
                  borderRadius: "20px",
                  fontSize: "11px",
                  fontWeight: "600",
                  display: "inline-block",
                  background:
                    estado === "Disponible"
                      ? "#dcfce7"
                      : estado === "Bajo"
                        ? "#fef3c7"
                        : "#fee2e2",
                  color:
                    estado === "Disponible"
                      ? "#15803d"
                      : estado === "Bajo"
                        ? "#b45309"
                        : "#b91c1c"
                };

                return (
                  <tr key={item.id} style={trStyle}>

                    <td style={tdStyle}>
                      <div style={brandText}>
                        {marcaProducto?.nombre || "Genérico"}
                      </div>

                      <div style={productText}>
                        {item.nombre}
                      </div>
                    </td>

                    <td style={tdStyle}>
                      {item.tipoProducto}
                    </td>

                    <td style={{
                      ...tdStyle,
                      fontWeight: "600"
                    }}>
                      {stock}
                    </td>

                    <td style={{
                      ...tdStyle,
                      color: "#64748b"
                    }}>
                      {esBasico ? "Básico" : stockMinimo}
                    </td>

                    <td style={tdStyle}>
                      <span style={estadoBadgeStyle}>
                        {estado}
                      </span>
                    </td>

                    <td style={priceText}>
                      ${Number(item.precio).toLocaleString(
                        "es-MX",
                        {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        }
                      )}
                    </td>

                    <td style={{
                      ...tdStyle,
                      textAlign: "right"
                    }}>
                      <button
                        onClick={() => {
                          setEditandoId(item.id);
                          setShowModal(true);
                        }}
                        style={actionBtn}
                      >
                        <FaEdit />
                      </button>

                      <button
                        onClick={() => {
                          setProductoAEliminar(item);
                          setShowDeleteModal(true);
                        }}
                        style={deleteBtn}
                      >
                        <FaTrash />
                      </button>
                    </td>

                  </tr>
                );
              })

            ) : (
              <tr>
                <td
                  colSpan="7"
                  style={{
                    textAlign: "center",
                    padding: "40px",
                    color: "#64748b"
                  }}
                >
                  No hay productos registrados.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* PAGINACIÓN */}
        {totalPaginas > 1 && (
          <div style={estiloPaginacion}>

            <p style={{
              fontSize: "14px",
              color: "#64748b",
              margin: 0
            }}>
              Mostrando{" "}
              <span style={{
                fontWeight: "700",
                color: "#0e2a5a"
              }}>
                {primerIndice + 1}
              </span>{" "}
              a{" "}
              <span style={{
                fontWeight: "700",
                color: "#0e2a5a"
              }}>
                {Math.min(
                  ultimoIndice,
                  productosFiltrados.length
                )}
              </span>{" "}
              de {productosFiltrados.length} registros
            </p>

            <div style={{
              display: "flex",
              gap: "10px"
            }}>
              <button
                onClick={() => setPaginaActual(
                  p => Math.max(1, p - 1)
                )}
                disabled={paginaActual === 1}
                style={estiloBtnPagina(paginaActual === 1)}
              >
                <FaChevronLeft fontSize="12px" />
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
                onClick={() => setPaginaActual(
                  p => Math.min(totalPaginas, p + 1)
                )}
                disabled={paginaActual === totalPaginas}
                style={estiloBtnPagina(
                  paginaActual === totalPaginas
                )}
              >
                <FaChevronRight fontSize="12px" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL CREAR / EDITAR */}
      {showModal && (
        <div style={overlayStyle}>
          <div style={modalStyle}>

            <div style={modalHeader}>
              <FaBoxOpen color="#0e2a5a" size={20} />

              <h3 style={{
                margin: 0,
                fontSize: "18px"
              }}>
                {editandoId
                  ? "Editar Producto e Inventario"
                  : "Nuevo Producto"}
              </h3>
            </div>

            <form
              onSubmit={handleGuardar}
              style={formStyle}
            >

              <div style={inputGroup}>
                <label style={labelStyle}>
                  Nombre del Producto
                </label>

                <input
                  name="nombre"
                  defaultValue={productoActual?.nombre}
                  required
                  style={inputStyle}
                  placeholder="Ej. Camisa Deportiva"
                />
              </div>

              <div style={inputGroup}>
                <label style={labelStyle}>Marca</label>

                <select
                  name="idmarca"
                  defaultValue={productoActual?.idmarca}
                  required
                  style={inputStyle}
                >
                  <option value="">Seleccionar...</option>

                  {marcas.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div style={inputGroup}>
                <label style={labelStyle}>
                  Variedad (Sabor/Modelo/Talla)
                </label>

                <input
                  name="tipoProducto"
                  defaultValue={productoActual?.tipoProducto}
                  required
                  style={inputStyle}
                  placeholder="Ej. Talla M"
                />
              </div>

              <div style={inputGroup}>
                <label style={labelStyle}>
                  Precio de venta ($)
                </label>

                <input
                  name="precio"
                  type="number"
                  step="0.01"
                  min="0"
                  defaultValue={productoActual?.precio}
                  required
                  style={inputStyle}
                  placeholder="0.00"
                />
              </div>

              <div style={{
                display: "flex",
                gap: "10px"
              }}>

                <div style={{
                  ...inputGroup,
                  flex: 1
                }}>
                  <label style={labelStyle}>
                    Stock Inicial
                  </label>

                  <input
                    name="stock"
                    type="number"
                    min="0"
                    defaultValue={
                      productoActual?.inventario?.stock ?? 0
                    }
                    required
                    style={inputStyle}
                    placeholder="0"
                  />
                </div>

                {/* PUNTO DE REORDEN: ESTÁNDAR Y PREMIUM */}
                {!esBasico && (
                  <div style={{
                    ...inputGroup,
                    flex: 1
                  }}>
                    <label style={labelStyle}>
                      Punto de Reorden (Mínimo)
                    </label>

                    <input
                      name="stock_minimo"
                      type="number"
                      min="0"
                      defaultValue={
                        productoActual?.inventario?.stock_minimo ?? 10
                      }
                      required
                      style={inputStyle}
                      placeholder="10"
                    />
                  </div>
                )}

              </div>

              <div style={modalFooter}>
                <button
                  type="button"
                  onClick={cerrarModal}
                  style={btnCancel}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  style={btnSave}
                >
                  Guardar
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* MODAL ELIMINAR */}
      {showDeleteModal && (
        <div style={overlayStyle}>
          <div style={{
            ...modalStyle,
            width: "300px",
            padding: "30px",
            textAlign: "center"
          }}>

            <FaExclamationTriangle
              color="#ef4444"
              size={40}
              style={{ marginBottom: "15px" }}
            />

            <p style={{
              margin: "0 0 20px 0",
              color: "#1e293b"
            }}>
              ¿Deseas eliminar{" "}
              <b>{productoAEliminar?.nombre}</b>{" "}
              y su inventario?
            </p>

            <div style={{
              display: "flex",
              gap: "10px"
            }}>
              <button
                onClick={() => setShowDeleteModal(false)}
                style={btnCancel}
              >
                No
              </button>

              <button
                onClick={ejecutarEliminacion}
                style={btnConfirmDelete}
              >
                Eliminar
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL DE ALERTAS: EXCLUSIVO PREMIUM */}
      {showModalAlertas && esPremium && (
        <div style={overlayStyle}>
          <div style={{
            ...modalStyle,
            width: "500px"
          }}>

            <div style={modalHeader}>
              <FaBell color="#d97706" size={20} />

              <h3 style={{
                margin: 0,
                fontSize: "18px"
              }}>
                Productos que Necesitan Reorden
              </h3>
            </div>

            <div style={{
              padding: "20px",
              maxHeight: "300px",
              overflowY: "auto"
            }}>

              {alertasReorden.length > 0 ? (

                alertasReorden.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "12px",
                      borderBottom: "1px solid #f1f5f9"
                    }}
                  >

                    <div>
                      <p style={{
                        margin: 0,
                        fontWeight: "600",
                        color: "#0f172a"
                      }}>
                        {item.producto?.nombre}
                      </p>

                      <p style={{
                        margin: "2px 0 0 0",
                        fontSize: "12px",
                        color: "#64748b"
                      }}>
                        Stock actual: <b>{item.stock}</b>{" "}
                        (Mínimo: {item.stock_minimo})
                      </p>
                    </div>

                    <span style={{
                      padding: "4px 8px",
                      borderRadius: "6px",
                      fontSize: "11px",
                      fontWeight: "600",
                      background:
                        item.estado === "Agotado"
                          ? "#fee2e2"
                          : "#fef3c7",
                      color:
                        item.estado === "Agotado"
                          ? "#b91c1c"
                          : "#b45309"
                    }}>
                      {item.estado}
                    </span>

                  </div>
                ))

              ) : (
                <p style={{
                  textAlign: "center",
                  color: "#64748b",
                  padding: "20px"
                }}>
                  ¡Excelente! No hay productos en stock bajo ni agotados.
                </p>
              )}

            </div>

            <div style={{
              padding: "15px 24px",
              background: "#f8fafc",
              display: "flex",
              justifyContent: "flex-end"
            }}>
              <button
                onClick={() => setShowModalAlertas(false)}
                style={btnCancel}
              >
                Cerrar
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}


// =====================================================
// ESTILOS VISUALES ORIGINALES
// =====================================================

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

const btnPlusStyle = {
  background: "#0f172a",
  color: "white",
  padding: "10px 20px",
  borderRadius: "10px",
  border: "none",
  cursor: "pointer",
  fontWeight: "600",
  fontSize: "14px",
  display: "flex",
  alignItems: "center",
  gap: "8px"
};

const cardsContainer = {
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: "14px",
  marginBottom: "18px"
};

const cardStyle = {
  background: "#ffffff",
  padding: "18px 16px",
  borderRadius: "14px",
  border: "1px solid #e2e8f0",
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: "12px",
  boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
  minWidth: 0
};

const iconBox = {
  width: "32px",
  height: "32px",
  borderRadius: "9px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center"
};

const cardTitle = {
  fontSize: "11px",
  color: "#64748b",
  fontWeight: "700",
  textTransform: "uppercase",
  letterSpacing: "0.04em"
};

const cardValue = {
  fontSize: "24px",
  color: "#0e2a5a",
  fontWeight: "800",
  margin: 0
};

const searchInputStyle = {
  width: "300px",
  padding: "10px 14px",
  borderRadius: "10px",
  border: "1px solid #e2e8f0",
  outline: "none",
  fontSize: "14px",
  background: "white"
};

const tableCardStyle = {
  background: "white",
  borderRadius: "16px",
  border: "1px solid #e2e8f0",
  overflow: "hidden",
  boxShadow: "0 1px 3px rgba(0,0,0,0.02)"
};

const tableStyle = {
  width: "100%",
  borderCollapse: "collapse"
};

const thRowStyle = {
  background: "#fcfcfc"
};

const thStyle = {
  padding: "16px 20px",
  textAlign: "left",
  color: "#64748b",
  fontSize: "11px",
  fontWeight: "700",
  letterSpacing: "0.05em",
  textTransform: "uppercase",
  borderBottom: "1px solid #f1f5f9"
};

const trStyle = {
  borderBottom: "1px solid #f1f5f9"
};

const tdStyle = {
  padding: "16px 20px"
};

const brandText = {
  fontWeight: "600",
  color: "#0f172a",
  fontSize: "14px"
};

const productText = {
  fontSize: "12px",
  color: "#64748b",
  marginTop: "2px"
};

const priceText = {
  padding: "16px 20px",
  fontWeight: "700",
  color: "#0f172a",
  fontSize: "14px"
};

const actionBtn = {
  background: "none",
  border: "none",
  cursor: "pointer",
  color: "#64748b",
  fontSize: "16px",
  padding: "8px",
  borderRadius: "6px"
};

const deleteBtn = {
  ...actionBtn,
  color: "#cbd5e1",
  marginLeft: "4px"
};

const estiloPaginacion = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "20px 24px",
  borderTop: "1px solid #f1f5f9",
  background: "#fcfcfc"
};

const estiloBtnPagina = (disabled) => ({
  width: "36px",
  height: "36px",
  borderRadius: "10px",
  border: "1px solid #e2e8f0",
  background: disabled ? "#f8fafc" : "white",
  color: disabled ? "#cbd5e1" : "#1e293b",
  cursor: disabled ? "not-allowed" : "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: "600"
});

const estiloBtnPaginaActivo = {
  width: "36px",
  height: "36px",
  borderRadius: "10px",
  border: "none",
  background: "#0e2a5a",
  color: "white",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: "700"
};

const overlayStyle = {
  position: "fixed",
  inset: 0,
  background: "rgba(15, 23, 42, 0.4)",
  backdropFilter: "blur(4px)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  zIndex: 100
};

const modalStyle = {
  background: "white",
  borderRadius: "20px",
  width: "450px",
  boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)",
  overflow: "hidden"
};

const modalHeader = {
  padding: "24px",
  borderBottom: "1px solid #f1f5f9",
  display: "flex",
  alignItems: "center",
  gap: "12px"
};

const formStyle = {
  padding: "24px"
};

const inputGroup = {
  marginBottom: "16px"
};

const labelStyle = {
  display: "block",
  fontSize: "12px",
  fontWeight: "600",
  color: "#475569",
  marginBottom: "6px"
};

const inputStyle = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: "8px",
  border: "1px solid #e2e8f0",
  fontSize: "14px",
  outline: "none",
  boxSizing: "border-box"
};

const modalFooter = {
  display: "flex",
  gap: "12px",
  marginTop: "24px"
};

const btnSave = {
  flex: 2,
  padding: "12px",
  background: "#0f172a",
  color: "white",
  border: "none",
  borderRadius: "10px",
  cursor: "pointer",
  fontWeight: "600"
};

const btnCancel = {
  flex: 1,
  padding: "12px",
  background: "#f8fafc",
  color: "#64748b",
  border: "1px solid #e2e8f0",
  borderRadius: "10px",
  cursor: "pointer",
  fontWeight: "600"
};

const btnConfirmDelete = {
  ...btnSave,
  background: "#ef4444"
};
