import { jsPDF } from "jspdf";
import React, { useEffect, useState } from "react";
import {
  FaCrown, FaCreditCard, FaFileInvoice, FaStar,
  FaCheckCircle, FaUniversity, FaPlus, FaLayerGroup,
  FaBox, FaChartBar, FaHeadset, FaBullhorn, FaQrcode, FaDownload
} from "react-icons/fa";
import Swal from "sweetalert2";

const API = "http://127.0.0.1:8000/api";

const recuperacionesEnCurso = new Map();

const informacion = {
  basico: {
    titulo: "Prueba Gratuita",
    beneficios: [
      "Hasta 75 productos",
      "Cobros con QR y tarjeta",
      "Inventario básico",
      "Reportes básicos",
    ],
  },
  estandar: {
    titulo: "Plan Estándar",
    beneficios: [
      "Productos ilimitados",
      "Cobros con QR y tarjeta",
      "Inventario e historial completos",
      "Reportes y gráficas generales",
      "Exportación a Excel",
      "Código QR con diseño básico",
    ],
  },
  premium: {
    titulo: "Plan Premium",
    beneficios: [
      "Todo lo de Estándar",
      "Análisis avanzado de ventas",
      "Alertas de stock mínimo",
      "Diseño personalizado de QR",
      "Programa de puntos",
      "Cobros en OXXO",
    ],
  },
};

const comparativa = [
  { nombre: "Productos", valores: ["Hasta 75", "Ilimitados", "Ilimitados"] },
  { nombre: "Cobros QR y tarjeta", valores: [true, true, true] },
  { nombre: "Inventario e historial", valores: ["Básicos", "Completos", "Completos"] },
  { nombre: "Reportes y gráficas", valores: ["Básicos", "Generales", "Avanzados"] },
  { nombre: "Exportar Excel", valores: [false, true, true] },
  { nombre: "Funciones exclusivas", valores: ["—", "QR básico", "5 extras Premium"] },
];

const dinero = (cantidad) =>
  Number(cantidad || 0).toLocaleString("es-MX", {
    style: "currency",
    currency: "MXN"
  });

const fecha = (valor) => {
  if (!valor) return "Sin fecha";

  const f = new Date(String(valor).replace(" ", "T"));

  return Number.isNaN(f.getTime())
    ? valor
    : f.toLocaleDateString("es-MX", {
        day: "2-digit",
        month: "long",
        year: "numeric"
      });
};

export default function Cuenta() {
  const [seccion, setSeccion] = useState("planes");
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [procesandoPlan, setProcesandoPlan] = useState(null);

  useEffect(() => {
    let cancelado = false;

    const iniciar = async () => {
      setCargando(true);
      setError("");

      const parametros = new URLSearchParams(window.location.search);
      const checkout = parametros.get("checkout");
      const sessionId = parametros.get("session_id");
      const token = localStorage.getItem("token");

      try {
        if (!token) throw new Error("Debes iniciar sesión.");

        if (checkout === "success") {
          if (!sessionId || !sessionId.startsWith("cs_")) {
            throw new Error("No se encontró el identificador del pago. Conserva la URL de regreso para recuperar la compra.");
          }

          // Se reutiliza la misma petición en React StrictMode para no
          // intentar procesar el mismo Checkout dos veces.
          if (!recuperacionesEnCurso.has(sessionId)) {
            const solicitud = fetch(`${API}/negocio/suscripcion/recuperar`, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                Accept: "application/json",
                "Content-Type": "application/json"
              },
              body: JSON.stringify({ session_id: sessionId })
            }).then(async (respuesta) => {
              const resultado = await respuesta.json().catch(() => ({}));
              if (!respuesta.ok) {
                throw new Error(resultado.message || `No se pudo confirmar el pago (${respuesta.status}).`);
              }
              return resultado;
            });
            recuperacionesEnCurso.set(sessionId, solicitud);
            solicitud.catch(() => recuperacionesEnCurso.delete(sessionId));
          }

          // No eliminamos la URL hasta que Laravel confirme el registro.
          await recuperacionesEnCurso.get(sessionId);
          if (cancelado) return;
          window.history.replaceState({}, "", window.location.pathname);
          Swal.fire({
            icon: "success",
            title: "¡Pago confirmado!",
            text: "Tu plan se actualizó correctamente.",
            confirmButtonColor: "#0e2a5a"
          });
        } else if (checkout === "cancel") {
          window.history.replaceState({}, "", window.location.pathname);
          if (!cancelado) {
            Swal.fire({
              icon: "info",
              title: "Pago cancelado",
              text: "No se realizó ningún cobro desde esta pantalla.",
              confirmButtonColor: "#0e2a5a"
            });
          }
        }

        const respuesta = await fetch(`${API}/negocio/suscripcion`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }
        });
        const resultado = await respuesta.json().catch(() => ({}));
        if (!respuesta.ok) {
          throw new Error(resultado.message || `Error del servidor: ${respuesta.status}`);
        }
        if (!cancelado) setDatos(resultado);
      } catch (err) {
        if (!cancelado) {
          setError(err.message || "No se pudieron cargar los datos.");
          if (checkout === "success") {
            Swal.fire({
              icon: "warning",
              title: "No pudimos actualizar tu plan",
              text: "El pago no se volverá a cobrar. Conserva la URL de esta página e intenta recargarla. Detalle: " + (err.message || "Error desconocido"),
              confirmButtonColor: "#0e2a5a"
            });
          }
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    };

    iniciar();
    return () => { cancelado = true; };
  }, []);

  const recuperarPagoManual = async () => {
    const respuesta = await Swal.fire({
      title: "Recuperar pago de Stripe",
      text: "Pega el ID completo de la sesión de Checkout (cs_test_...). No se realizará otro cobro.",
      input: "text",
      inputPlaceholder: "cs_test_...",
      showCancelButton: true,
      confirmButtonText: "Activar pago realizado",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#0e2a5a",
      inputValidator: (valor) => !valor?.trim().startsWith("cs_") ? "Pega un código de sesión que comience con cs_" : undefined
    });
    if (!respuesta.isConfirmed) return;
    const sessionId = respuesta.value.trim();
    setCargando(true);
    setError("");
    try {
      const token = localStorage.getItem("token");
      if (!token) throw new Error("Inicia sesión de nuevo.");
      const recuperacion = await fetch(`${API}/negocio/suscripcion/recuperar`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId })
      });
      const resultado = await recuperacion.json().catch(() => ({}));
      if (!recuperacion.ok) throw new Error(resultado.message || `Error ${recuperacion.status}`);
      const consulta = await fetch(`${API}/negocio/suscripcion`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }
      });
      const nuevosDatos = await consulta.json().catch(() => ({}));
      if (!consulta.ok) throw new Error(nuevosDatos.message || "No se pudo actualizar el plan en pantalla.");
      setDatos(nuevosDatos);
      await Swal.fire({ icon: "success", title: "Pago verificado", text: resultado.message || "Suscripción actualizada", confirmButtonColor: "#0e2a5a" });
    } catch (e) {
      setError(e.message);
      await Swal.fire({ icon: "error", title: "No se pudo recuperar el pago", text: e.message, confirmButtonColor: "#0e2a5a" });
    } finally {
      setCargando(false);
    }
  };

  const planes = (datos?.planes || []).map((p) => {
    const clave = String(p.nombre).toLowerCase();

    return {
      ...p,
      clave,
      titulo: informacion[clave]?.titulo || p.nombre,
      beneficios: informacion[clave]?.beneficios || []
    };
  });

  const suscripcion = datos?.suscripcion || null;
  const vigente = datos?.vigente === true;

  const nombrePlan = suscripcion
    ? informacion[String(suscripcion.nombre).toLowerCase()]
        ?.titulo || suscripcion.nombre
    : "Sin suscripción";

  const aviso = (mensaje) => {
    Swal.fire({
      title: "Próximamente",
      text: mensaje,
      icon: "info",
      confirmButtonColor: "#0e2a5a"
    });
  };

  const seleccionarPlan = async (plan) => {
    if (procesandoPlan !== null) return;

    if (vigente && Number(suscripcion?.idplan) === Number(plan.id)) {
      await Swal.fire({
        icon: "info",
        title: "Este es tu plan actual",
        text: `Tu plan ${plan.titulo} vence el ${fecha(suscripcion.fecha_fin)}.`,
        confirmButtonColor: "#0e2a5a"
      });
      return;
    }

    if (plan.clave === "basico" || Number(plan.precio) <= 0) {
      aviso("La activación de la prueba gratuita todavía no está disponible.");
      return;
    }

    const confirmacion = await Swal.fire({
      icon: "question",
      title: vigente ? `Cambiar a ${plan.titulo}` : `Contratar ${plan.titulo}`,
      html: vigente
        ? `<p>Actualmente tienes <b>${nombrePlan}</b>.</p><p>Pagarás <b>${dinero(plan.precio)}</b> por ${plan.dias} días. Al confirmarse tu pago, tu plan anterior será reemplazado y comenzarán 30 días nuevos.</p><p><b>Los días restantes no se acumulan y no hay reembolso automático.</b></p>`
        : `<p>Pagarás <b>${dinero(plan.precio)}</b> por ${plan.dias} días.</p><p>Pago único, sin renovación automática.</p>`,
      showCancelButton: true,
      confirmButtonText: "Continuar al pago",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#0e2a5a"
    });

    if (!confirmacion.isConfirmed) return;

    setProcesandoPlan(plan.id);
    try {
      const token = localStorage.getItem("token");
      if (!token) throw new Error("Debes iniciar sesión para contratar un plan.");

      const respuesta = await fetch(`${API}/negocio/suscripcion/checkout`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ idplan: Number(plan.id) })
      });

      const resultado = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) {
        throw new Error(resultado.message || `Error al crear el pago (${respuesta.status}).`);
      }

      if (!resultado.checkout_url || !resultado.checkout_url.startsWith("https://checkout.stripe.com/")) {
        throw new Error("Laravel no devolvió una URL válida de Stripe Checkout.");
      }

      window.location.assign(resultado.checkout_url);
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "No se pudo iniciar el pago",
        text: err.message || "Inténtalo de nuevo.",
        confirmButtonColor: "#0e2a5a"
      });
      setProcesandoPlan(null);
    }
  };

  const descargarComprobante = (pago) => {
    if (String(pago.status || "").toLowerCase() !== "completado") {
      Swal.fire({
        icon: "info",
        title: "Pago no completado",
        text: "Solo puedes descargar comprobantes de pagos completados.",
        confirmButtonColor: "#0e2a5a"
      });
      return;
    }

    try {
      const pdf = new jsPDF({ unit: "mm", format: "a4" });
      const folio = String(pago.id ?? "Sin folio");
      const fechaPago = fecha(pago.fecha_pago);
      const monto = dinero(pago.monto);
      const metodo = String(pago.metodo_pago || "No indicado");
      const estado = String(pago.status || "Completado");

      pdf.setFillColor(14, 42, 90);
      pdf.rect(0, 0, 210, 46, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(25);
      pdf.text("ImpulsaPay", 20, 25);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text("COMPROBANTE DE PAGO DE SUSCRIPCION", 20, 34);

      pdf.setTextColor(14, 42, 90);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(18);
      pdf.text("Pago registrado", 20, 63);
      pdf.setFontSize(11);
      pdf.setTextColor(85, 100, 125);
      pdf.setFont("helvetica", "normal");
      pdf.text("Detalle del pago registrado en ImpulsaPay", 20, 71);

      const filas = [
        ["Folio", folio],
        ["Fecha de pago", fechaPago],
        ["Monto", monto],
        ["Metodo de pago", metodo],
        ["Estado", estado]
      ];

      let y = 88;
      filas.forEach(([etiqueta, valor]) => {
        pdf.setDrawColor(225, 232, 243);
        pdf.line(20, y + 6, 190, y + 6);
        pdf.setTextColor(14, 42, 90);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(11);
        pdf.text(etiqueta, 20, y);
        pdf.setTextColor(55, 70, 95);
        pdf.setFont("helvetica", "normal");
        const texto = pdf.splitTextToSize(String(valor), 95);
        pdf.text(texto, 85, y);
        y += Math.max(17, texto.length * 6 + 9);
      });

      pdf.setFontSize(9);
      pdf.setTextColor(110, 125, 145);
      pdf.text(
        "Comprobante informativo generado con datos del historial de pagos.",
        20, 255
      );
      pdf.text(
        "No es una factura fiscal CFDI ni un recibo oficial de Stripe.",
        20, 262
      );
      pdf.save(`ImpulsaPay-Comprobante-${folio}.pdf`);
    } catch (error) {
      console.error("Error generando comprobante:", error);
      Swal.fire({
        icon: "error",
        title: "No se pudo generar el PDF",
        text: "Intenta descargar el comprobante nuevamente.",
        confirmButtonColor: "#0e2a5a"
      });
    }
  };

  const cambiarPlan = async () => {
    const disponibles = planes.filter((p) => Number(p.precio) > 0 &&
      (!vigente || Number(p.id) !== Number(suscripcion?.idplan)));
    if (!disponibles.length) {
      Swal.fire({ icon: "info", title: "No hay otros planes disponibles", confirmButtonColor: "#0e2a5a" });
      return;
    }
    const opciones = Object.fromEntries(
      disponibles.map((p) => [String(p.id), `${p.titulo} — ${dinero(p.precio)} / ${p.dias} días`])
    );
    const seleccion = await Swal.fire({
      title: "Cambiar de plan",
      text: "El nuevo plan comienza después de confirmar el pago. Los días restantes no se acumulan.",
      input: "select",
      inputOptions: opciones,
      inputValue: String(disponibles[0].id),
      showCancelButton: true,
      confirmButtonText: "Continuar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#0e2a5a",
      inputValidator: (value) => !value ? "Selecciona un plan" : undefined
    });
    if (!seleccion.isConfirmed) return;
    const elegido = disponibles.find((p) => String(p.id) === String(seleccion.value));
    if (elegido) await seleccionarPlan(elegido);
  };

  return (
    <div className="ip-cuenta">
      <style>{`
        .ip-cuenta {
          background: #f7f9fd;
          min-height: 100vh;
          padding: 25px;
          color: #0e2147;
          font-family: Inter, Arial, sans-serif;
        }

        .ip-cuenta * {
          box-sizing: border-box;
        }

        .ip-cuenta h1,
        .ip-cuenta h2,
        .ip-cuenta h3,
        .ip-cuenta p {
          margin-top: 0;
        }

        .ip-title-row {
          display: flex;
          align-items: center;
          gap: 16px;
          margin-bottom: 24px;
        }

        .ip-title-icon {
          width: 60px;
          height: 60px;
          background: #0e2a5a;
          color: white;
          border-radius: 15px;
          display: grid;
          place-items: center;
          font-size: 25px;
          flex-shrink: 0;
        }

        .ip-title-row h1 {
          font-size: 27px;
          font-weight: 800;
          margin-bottom: 5px;
        }

        .ip-muted {
          color: #70819c;
          font-size: 13px;
          line-height: 1.5;
        }

        .ip-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 24px;
        }

        .ip-tab {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          background: white;
          border: 1px solid #dce5f1;
          padding: 13px 22px;
          border-radius: 10px;
          font-weight: 700;
          color: #10254b;
          cursor: pointer;
        }

        .ip-tab.active {
          background: #0e2a5a;
          color: white;
        }

        .ip-layout {
          display: grid;
          grid-template-columns:
            minmax(0, 1.65fr) minmax(290px, 1fr);
          gap: 18px;
          align-items: start;
        }

        .ip-left,
        .ip-right {
          display: flex;
          flex-direction: column;
          gap: 18px;
          min-width: 0;
        }

        .ip-panel {
          background: white;
          border: 1px solid #e1e8f3;
          border-radius: 17px;
          padding: 22px;
          min-width: 0;
          box-shadow:
            0 5px 20px rgba(20, 45, 90, 0.035);
        }

        .ip-section-title {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 18px;
          font-weight: 800;
          margin-bottom: 17px;
        }

        .ip-section-title svg {
          color: #0e2a5a;
        }

        .ip-table-wrap {
          overflow-x: auto;
        }

        .ip-benefits {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
          text-align: center;
        }

        .ip-benefits th,
        .ip-benefits td {
          padding: 9px 8px;
          border-bottom: 1px solid #e5eaf3;
        }

        .ip-benefits th:first-child,
        .ip-benefits td:first-child {
          text-align: left;
          font-weight: 650;
        }

        .ip-benefits tr:last-child td {
          border-bottom: none;
        }

        .ip-benefits th:nth-child(3),
        .ip-benefits td:nth-child(3) {
          background: #eaf2ff;
        }

        .ip-check {
          color: #1165f5;
          font-size: 15px;
        }
        .ip-not-included { color: #a4b1c5; font-size: 17px; }
        .ip-benefits tbody tr:hover td { background-color: #f6f9ff; }
        .ip-benefits tbody tr:hover td:nth-child(3) { background-color: #e4efff; }

        .ip-plan-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
          margin-bottom: 20px;
        }

        .ip-plan-heading .ip-section-title {
          margin-bottom: 5px;
        }

        .ip-pricing {
          display: grid;
          grid-template-columns:
            repeat(3, minmax(0, 1fr));
          gap: 12px;
          align-items: stretch;
        }

        .ip-price-card {
          position: relative;
          border: 1px solid #e0e7f2;
          border-radius: 15px;
          padding: 20px 13px 15px;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          min-width: 0;
        }

        .ip-price-card.featured {
          background: #edf4ff;
          border: 1.5px solid #1265ff;
        }

        .ip-popular {
          position: absolute;
          top: -13px;
          background: #1265ff;
          color: white;
          border-radius: 30px;
          padding: 6px 15px;
          font-size: 11px;
          font-weight: 700;
          white-space: nowrap;
        }

        .ip-plan-icon {
          display: grid;
          place-items: center;
          width: 40px;
          height: 40px;
          background: #e3eeff;
          color: #1265ff;
          border-radius: 12px;
          margin-bottom: 12px;
        }

        .ip-price-card h3 {
          font-size: 15px;
          font-weight: 800;
          margin-bottom: 8px;
        }

        .ip-price {
          font-size: clamp(25px, 3vw, 39px);
          font-weight: 850;
          letter-spacing: -1px;
          line-height: 1.1;
        }

        .ip-price-period {
          font-size: 12px;
          color: #405b82;
          margin: 7px 0 18px;
        }

        .ip-features {
          list-style: none;
          padding: 0;
          margin: 0 0 23px;
          width: 100%;
          text-align: left;
          flex: 1;
        }

        .ip-features li {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          font-size: 11px;
          margin-bottom: 13px;
          line-height: 1.4;
        }

        .ip-features svg {
          color: #0e2a5a;
          flex-shrink: 0;
          margin-top: 2px;
        }

        .ip-btn {
          background: white;
          border: 1px solid #0e2a5a;
          border-radius: 9px;
          padding: 12px 13px;
          width: 100%;
          font-weight: 750;
          color: #0e2a5a;
          cursor: pointer;
          font-size: 12px;
        }

        .ip-btn.primary {
          background: #0863f6;
          border-color: #0863f6;
          color: white;
        }

        .ip-btn:disabled {
          opacity: 0.65;
          cursor: default;
        }

        .ip-current {
          background:
            linear-gradient(115deg, #fff 30%, #e8f1ff);
        }

        .ip-current-label {
          display: flex;
          align-items: center;
          gap: 9px;
          font-size: 16px;
          font-weight: 800;
          margin-bottom: 17px;
        }

        .ip-current-label svg {
          color: #1265ff;
        }

        .ip-current h3 {
          font-size: 21px;
          margin-bottom: 10px;
        }

        .ip-active {
          display: inline-block;
          background: #d5f8e4;
          color: #08773d;
          padding: 5px 11px;
          border-radius: 30px;
          font-size: 11px;
          margin-left: 8px;
          vertical-align: middle;
        }

        .ip-active.expired {
          background: #fff0d6;
          color: #995c00;
        }

        .ip-current .ip-btn {
          margin-top: 14px;
        }

        .ip-method {
          border: 1px solid #e0e7f2;
          border-radius: 11px;
          padding: 12px;
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 9px;
          font-size: 12px;
        }

        .ip-method small {
          display: block;
          color: #8a9ab1;
          font-size: 10px;
          margin-top: 4px;
        }

        .ip-add {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-top: 12px;
        }

        .ip-empty {
          color: #7a8ba4;
          font-size: 13px;
          line-height: 1.6;
          padding: 14px 0;
        }

        .ip-history-wrap {
          overflow-x: auto;
        }

        .ip-history {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }

        .ip-history th,
        .ip-history td {
          text-align: left;
          padding: 14px 12px;
          border-bottom: 1px solid #e5eaf3;
        }

        .ip-history th {
          color: #405b82;
          background: #f7f9fd;
        }

        .ip-download {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 9px 12px;
          border: 1px solid #c8d8ef;
          border-radius: 9px;
          background: #eef4ff;
          color: #0e2a5a;
          font-weight: 750;
          font-size: 12px;
          white-space: nowrap;
          cursor: pointer;
        }

        .ip-download:hover:not(:disabled) {
          background: #dceaff;
        }

        .ip-download:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .ip-status {
          display: inline-block;
          border-radius: 20px;
          padding: 5px 9px;
          background: #edf2fb;
          color: #344c70;
          font-size: 11px;
          font-weight: 700;
        }

        @media (max-width: 1100px) {
          .ip-layout {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 650px) {
          .ip-cuenta {
            padding: 14px;
          }

          .ip-title-row h1 {
            font-size: 21px;
          }

          .ip-title-icon {
            width: 46px;
            height: 46px;
          }

          .ip-panel {
            padding: 15px;
          }

          .ip-pricing {
            grid-template-columns: 1fr;
            gap: 20px;
          }

          .ip-tab {
            flex: 1;
            padding: 11px 8px;
            font-size: 11px;
          }
        }
      `}</style>

      <div className="ip-title-row">
        <div className="ip-title-icon">
          <FaLayerGroup />
        </div>

        <div>
          <h1>Planes y Facturación</h1>
          <p className="ip-muted">
            Gestiona tu suscripción, cambios de plan y comprobantes de pago.
          </p>
        </div>
      </div>

      <div className="ip-tabs">
        <button
          className={`ip-tab ${
            seccion === "planes" ? "active" : ""
          }`}
          onClick={() => setSeccion("planes")}
        >
          <FaCrown /> Planes
        </button>

        <button
          className={`ip-tab ${
            seccion === "facturas" ? "active" : ""
          }`}
          onClick={() => setSeccion("facturas")}
        >
          <FaFileInvoice /> Facturación
        </button>
      </div>

      {cargando && (
        <div className="ip-panel ip-empty">
          Cargando información de Laravel...
        </div>
      )}

      {!cargando && error && (
        <div className="ip-panel ip-empty" role="alert">
          Error: {error}
        </div>
      )}

      {!cargando && !error && seccion === "planes" && (
        <div className="ip-layout">
          <div className="ip-left">
            <div className="ip-panel">
              <h2 className="ip-section-title">
                <FaStar /> Beneficios por plan
              </h2>

              <div className="ip-table-wrap">
                <table className="ip-benefits">
                  <thead>
                    <tr>
                      <th>Beneficio</th>
                      <th>Prueba</th>
                      <th>Estándar</th>
                      <th>Premium</th>
                    </tr>
                  </thead>

                  <tbody>
                    {comparativa.map((fila) => (
                      <tr key={fila.nombre}>
                        <td>{fila.nombre}</td>
                        {fila.valores.map((valor, indice) => (
                          <td key={indice}>
                            {valor === true ? (
                              <FaCheckCircle className="ip-check" aria-label="Incluido" />
                            ) : valor === false ? (
                              <span className="ip-not-included" aria-label="No incluido">—</span>
                            ) : valor}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="ip-panel" id="elegir-plan">
              <div className="ip-plan-heading">
                <div>
                  <h2 className="ip-section-title">
                    <FaLayerGroup /> Elige tu plan
                  </h2>
                  <p className="ip-muted">
                    Selecciona el plan ideal para tu negocio.
                  </p>
                </div>

                <span className="ip-muted">
                  Precios registrados en Laravel
                </span>
              </div>

              <div className="ip-pricing">
                {planes.map((p, i) => {
                  const esActual =
                    vigente &&
                    Number(suscripcion?.idplan) === Number(p.id);

                  return (
                    <div
                      key={p.id}
                      className={`ip-price-card ${
                        p.clave === "estandar"
                          ? "featured"
                          : ""
                      }`}
                    >
                      {p.clave === "estandar" && (
                        <span className="ip-popular">
                          <FaCrown /> Más popular
                        </span>
                      )}

                      <div className="ip-plan-icon">
                        {i === 0 ? (
                          <FaStar />
                        ) : i === 1 ? (
                          <FaLayerGroup />
                        ) : (
                          <FaCrown />
                        )}
                      </div>

                      <h3>{p.titulo}</h3>

                      <div className="ip-price">
                        {dinero(p.precio)}
                      </div>

                      <div className="ip-price-period">
                        {p.clave === "basico"
                          ? `por ${p.dias} días`
                          : `MXN / ${p.dias} días`}
                      </div>

                      <ul className="ip-features">
                        {p.beneficios.map((beneficio, index) => (
                          <li key={index}>
                            <FaCheckCircle />
                            {beneficio}
                          </li>
                        ))}
                      </ul>

                      <button
                        className={`ip-btn ${
                          p.clave === "estandar"
                            ? "primary"
                            : ""
                        }`}
                        disabled={procesandoPlan !== null}
                        onClick={() => seleccionarPlan(p)}
                      >
                        {procesandoPlan === p.id
                          ? "Preparando pago..."
                          : esActual
                            ? "Plan actual"
                            : p.clave === "basico"
                              ? "Iniciar prueba"
                              : vigente
                                ? "Cambiar a este plan"
                                : "Suscribirse"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="ip-right">
            <div className="ip-panel ip-current">
              <div className="ip-current-label">
                <FaCrown /> Tu plan actual
              </div>

              <h3>
                {nombrePlan}
                <span
                  className={`ip-active ${
                    !vigente ? "expired" : ""
                  }`}
                >
                  {vigente
                    ? "Activo"
                    : suscripcion
                      ? "No vigente"
                      : "Sin plan"}
                </span>
              </h3>

              <p className="ip-muted">
                {suscripcion
                  ? `${
                      vigente ? "Vence" : "Venció"
                    } el ${fecha(suscripcion.fecha_fin)}.`
                  : "No tienes una suscripción registrada."}
              </p>

              {suscripcion && (
                <p className="ip-muted">
                  Estado registrado: {suscripcion.status}
                </p>
              )}

              <button
                className="ip-btn"
                onClick={cambiarPlan}
              >
                Cambiar plan
              </button>
              
            </div>

            <div className="ip-panel">
              <h2 className="ip-section-title">
                <FaCreditCard /> Pagos y comprobantes
              </h2>
              <p className="ip-muted">
                Paga tu suscripción de forma segura con tarjeta y consulta tus comprobantes.
                ImpulsaPay no almacena los datos de tu tarjeta.
              </p>
              <button className="ip-btn" onClick={() => setSeccion("facturas")}>
                <FaFileInvoice /> Ver pagos y comprobantes
              </button>
            </div>

          </div>
        </div>
      )}

      {!cargando && !error && seccion === "facturas" && (
        <div className="ip-panel">
          <h2 className="ip-section-title">
            <FaFileInvoice /> Historial de pagos
          </h2>

          <p className="ip-muted">
            Pagos de suscripción registrados en Laravel.
          </p>

          {!datos?.pagos?.length ? (
            <div className="ip-empty">
              No hay pagos registrados para este negocio.
            </div>
          ) : (
            <div className="ip-history-wrap">
              <table className="ip-history">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Monto</th>
                    <th>Método</th>
                    <th>Estado</th>
                    <th>Comprobante</th>
                  </tr>
                </thead>

                <tbody>
                  {datos.pagos.map((pago) => (
                    <tr key={pago.id}>
                      <td>{fecha(pago.fecha_pago)}</td>
                      <td>{dinero(pago.monto)}</td>
                      <td>{pago.metodo_pago || "No indicado"}</td>
                      <td>
                        <span className="ip-status">
                          {pago.status}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="ip-download"
                          onClick={() => descargarComprobante(pago)}
                          disabled={String(pago.status || "").toLowerCase() !== "completado"}
                          title="Descargar comprobante informativo en PDF"
                        >
                          <FaDownload /> Descargar PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          
        </div>
      )}
    </div>
  );
}
