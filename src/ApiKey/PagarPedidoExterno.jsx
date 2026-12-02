import React, { useEffect, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
    Elements,
    PaymentElement,
    useStripe,
    useElements
} from "@stripe/react-stripe-js";
import Swal from "sweetalert2";

const stripePromise = loadStripe(
    "pk_test_51TeVLCCE5hGDEGBLsDzQjc7DJsqcxbvNp4qP6fLZiPuYZxAVP1jk7nd9Ct3honQhf1ioA29PKWxV8cJvR1XzmEF2006OfrFvJW"
);

const API_URL = import.meta.env.VITE_API_URL;
const OPHELINA_URL = "https://ophelina-front.vercel.app/ophelina";


function FormularioPagoExterno({ clientSecret, pedidoId }) {
    const stripe = useStripe();
    const elements = useElements();


    const [cargando, setCargando] = useState(false);
    const [mensaje, setMensaje] = useState("");

    const pagar = async (e) => {
        e.preventDefault();

        if (!stripe || !elements) return;

        setCargando(true);
        setMensaje("");

        try {
            const resultado = await stripe.confirmPayment({
                elements,
                confirmParams: {
                    return_url: window.location.href
                },
                redirect: "if_required"
            });

            if (resultado.error) {
                setMensaje(resultado.error.message);
                setCargando(false);
                return;
            }

            if (resultado.paymentIntent?.status === "succeeded") {
                const respuesta = await fetch(
                    `${API_URL}/integraciones/confirmar-pago`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Accept": "application/json"
                        },
                        body: JSON.stringify({
                            pedido_id: pedidoId
                        })
                    }
                );

                const datos = await respuesta.json();

                if (datos.success) {
                    setMensaje("Pago realizado y confirmado correctamente.");

                    await Swal.fire({
                        icon: "success",
                        title: "¡Pago exitoso!",
                        html: `
                            <p style="color:#64748b;font-size:14px;">
                                Tu pago se realizó y confirmó correctamente.
                            </p>
                            <div style="
                                background:#f1f5f9;
                                padding:14px;
                                border-radius:12px;
                                margin-top:15px;
                            ">
                                <span style="
                                    display:block;
                                    color:#64748b;
                                    font-size:12px;
                                ">
                                    Número de pedido
                                </span>
                                <strong style="
                                    display:block;
                                    color:#173c78;
                                    font-size:22px;
                                    margin-top:5px;
                                ">
                                    #${pedidoId}
                                </strong>
                            </div>
                        `,
                        confirmButtonText: "Volver a Ophaline",
                        confirmButtonColor: "#2563eb",
                        allowOutsideClick: false,
                        allowEscapeKey: false,
                        customClass: {
                            popup: "ophelina-swal-popup",
                            confirmButton: "ophelina-swal-button"
                        }
                    }).then((result) => {
                        if (result.isConfirmed) {
                            window.location.href = OPHELINA_URL;
                        }
                    });
                } else {
                    setMensaje(
                        "El pago se realizó, pero el servidor no pudo confirmar el pedido."
                    );

                    await Swal.fire({
                        icon: "warning",
                        title: "Pago realizado",
                        text: "El pago se realizó, pero el servidor no pudo confirmar el pedido.",
                        confirmButtonColor: "#2563eb"
                    });
                }
            } else {
                setMensaje(
                    "Estado del pago: " +
                    (resultado.paymentIntent?.status || "pendiente")
                );
            }
        } catch (error) {
            setMensaje("Ocurrió un error al procesar el pago.");
        }

        setCargando(false);
    };

    return (
        <form onSubmit={pagar} className="ophelina-payment-form">
            <div className="ophelina-form-heading">
                <h3>Información de pago</h3>
                <p>Ingresa los datos de tu tarjeta para continuar.</p>
            </div>

            <div className="ophelina-payment-element">
                <PaymentElement />
            </div>

            <button
                type="submit"
                disabled={!stripe || cargando}
                className="ophelina-pay-button"
            >
                {cargando ? (
                    <>
                        <span className="ophelina-spinner-button"></span>
                        Procesando pago...
                    </>
                ) : (
                    <>
                        Pagar ahora
                        <span>→</span>
                    </>
                )}
            </button>

            {mensaje && (
                <div className="ophelina-message">
                    {mensaje}
                </div>
            )}

            <div className="ophelina-secure-note">
                <span>🔒</span>
                Pago protegido y procesado de forma segura.
            </div>
        </form>
    );
}

export default function PagarPedidoExterno() {
    const [clientSecret, setClientSecret] = useState("");
    const [pedidoId, setPedidoId] = useState("");
    const [error, setError] = useState("");
    const [productos, setProductos] = useState([]);
    const [monto, setMonto] = useState(0);
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const id = params.get("pedido_id");

        if (!id) {
            setError("No se encontró el identificador del pedido.");
            return;
        }

        setPedidoId(id);

        fetch(`${API_URL}/integraciones/obtener-pago/${id}`, {
            headers: {
                "Accept": "application/json"
            }
        })
            .then(async (response) => {
                const datos = await response.json();

                if (!response.ok || !datos.success) {
                    throw new Error(
                        datos.mensaje || "No se pudo recuperar el pago."
                    );
                }

                setClientSecret(datos.client_secret);
                setProductos(datos.productos || []);
setMonto(Number(datos.monto || 0));
            })
            .catch((error) => {
                setError(error.message);
            });
    }, []);

    if (error) {
        return (
            <div className="ophelina-page">
                <div className="ophelina-card ophelina-state-card">
                    <div className="ophelina-error-icon">!</div>
                    <h2>No se pudo cargar el pago</h2>
                    <p>{error}</p>

                    <button
                        className="ophelina-pay-button"
                        onClick={() => {
                            window.location.href = OPHELINA_URL;
                        }}
                    >
                        Volver a Ophelina
                    </button>
                </div>

                <EstilosPago />
            </div>
        );
    }

    if (!clientSecret) {
        return (
            <div className="ophelina-page">
                <div className="ophelina-card ophelina-state-card">
                    <div className="ophelina-spinner"></div>
                    <h2>Preparando tu pago</h2>
                    <p>
                        Estamos conectando de forma segura con la plataforma
                        de pagos.
                    </p>
                </div>

                <EstilosPago />
            </div>
        );
    }

    return (
        <div className="ophelina-page">
            <div className="ophelina-card">

                <header className="ophelina-header">
                    <div className="ophelina-brand">
                        <div className="ophelina-brand-icon">O</div>
                        <div>
                            <strong>ImpulsaPay x Ophaline</strong>
                            <span>Pago seguro</span>
                        </div>
                    </div>

                    <div className="ophelina-secure-badge">
                        <span></span>
                        Conexión segura
                    </div>
                </header>

                <main className="ophelina-content">
                    <div className="ophelina-title">
                        <span className="ophelina-eyebrow">
                            FINALIZAR COMPRA
                        </span>

                        <h1>Pago con tarjeta</h1>

                        <p>
                            Completa tu pago de manera rápida y segura.
                        </p>
                    </div>

                    <div className="ophelina-order">
                        <div className="ophelina-order-label">
                            <span>Referencia del pedido</span>
                            <strong>#{pedidoId}</strong>
                        </div>

                        <div className="ophelina-order-icon">
                            <span>✓</span>
                        </div>
                    </div>
                    <div className="ophelina-products">
    <h3>Resumen de compra</h3>

    {productos.length > 0 ? (
        productos.map((producto, index) => (
            <div
                className="ophelina-product-item"
                key={`${producto.referencia}-${index}`}
            >
                <div className="ophelina-product-info">
                    <strong>{producto.nombre}</strong>
                    <span>
                        {producto.cantidad} ×{" "}
                        {Number(producto.precio_unitario).toLocaleString(
                            "es-MX",
                            { style: "currency", currency: "MXN" }
                        )}
                    </span>
                </div>

                <strong>
                    {Number(producto.subtotal).toLocaleString(
                        "es-MX",
                        { style: "currency", currency: "MXN" }
                    )}
                </strong>
            </div>
        ))
    ) : (
        <p>No hay productos registrados en este pedido.</p>
    )}

    <div className="ophelina-total">
        <strong>Total a pagar</strong>
        <strong>
            {monto.toLocaleString("es-MX", {
                style: "currency",
                currency: "MXN"
            })}
        </strong>
    </div>
</div>

                    <Elements
                        stripe={stripePromise}
                        options={{ clientSecret }}
                    >
                        <FormularioPagoExterno
                            clientSecret={clientSecret}
                            pedidoId={pedidoId}
                        />
                    </Elements>
                </main>

                <footer className="ophelina-footer">
                    <span>ImpulsaPay</span>
                    <span>Procesamiento seguro de pagos</span>
                </footer>
            </div>

            <EstilosPago />
        </div>
    );
}

function EstilosPago() {
    return (
        <style>{`
            * {
                box-sizing: border-box;
            }

            .ophelina-page {
                min-height: 100vh;
                padding: 35px 16px;
                display: flex;
                align-items: center;
                justify-content: center;
                background: #f3f6fb;
                font-family: Inter, system-ui, -apple-system, sans-serif;
            }

            .ophelina-card {
                width: 100%;
                max-width: 490px;
                background: #fff;
                border: 1px solid #e8edf5;
                border-radius: 22px;
                box-shadow: 0 24px 70px rgba(22, 40, 80, .09);
                overflow: hidden;
            }

            .ophelina-header {
                min-height: 78px;
                padding: 15px 25px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                border-bottom: 1px solid #edf0f5;
                gap: 10px;
            }

            .ophelina-brand {
                display: flex;
                align-items: center;
                gap: 11px;
            }

            .ophelina-brand-icon {
                width: 38px;
                height: 38px;
                display: grid;
                place-items: center;
                background: linear-gradient(135deg, #2563eb, #1749bd);
                color: #fff;
                font-size: 19px;
                font-weight: 800;
                border-radius: 11px;
            }

            .ophelina-brand div:last-child {
                display: flex;
                flex-direction: column;
                gap: 3px;
            }

            .ophelina-brand strong {
                color: #17345c;
                font-size: 17px;
            }

            .ophelina-brand span {
                color: #94a3b8;
                font-size: 10px;
            }

            .ophelina-secure-badge {
                display: flex;
                align-items: center;
                gap: 7px;
                color: #64748b;
                font-size: 10px;
                font-weight: 700;
            }

            .ophelina-secure-badge span {
                width: 7px;
                height: 7px;
                border-radius: 50%;
                background: #16a36a;
            }

            .ophelina-content {
                padding: 30px 27px;
            }

            .ophelina-title {
                margin-bottom: 24px;
            }

            .ophelina-eyebrow {
                color: #2563eb;
                font-size: 10px;
                font-weight: 800;
                letter-spacing: 1.5px;
            }

            .ophelina-title h1 {
                margin: 8px 0;
                color: #17345c;
                font-size: 26px;
                letter-spacing: -.7px;
            }

            .ophelina-title p {
                color: #8795a9;
                font-size: 13px;
                margin: 0;
                line-height: 1.6;
            }

            .ophelina-order {
                padding: 16px 18px;
                border: 1px solid #e8edf5;
                border-radius: 13px;
                background: #f8faff;
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 26px;
            }

            .ophelina-order-label {
                display: flex;
                flex-direction: column;
                gap: 6px;
            }

            .ophelina-order-label span {
                color: #94a3b8;
                font-size: 10px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: .7px;
            }

            .ophelina-order-label strong {
                color: #263c59;
                font-size: 16px;
            }

            .ophelina-order-icon {
                width: 35px;
                height: 35px;
                display: grid;
                place-items: center;
                border-radius: 50%;
                background: #e4f5ec;
                color: #168653;
                font-weight: 800;
            }

            .ophelina-form-heading {
                margin-bottom: 17px;
            }

            .ophelina-form-heading h3 {
                margin: 0 0 6px;
                font-size: 16px;
                color: #263c59;
            }

            .ophelina-form-heading p {
                margin: 0;
                color: #8795a9;
                font-size: 12px;
                line-height: 1.5;
            }

            .ophelina-payment-element {
                padding: 3px 0;
            }

            .ophelina-pay-button {
                width: 100%;
                min-height: 51px;
                padding: 13px 18px;
                margin-top: 22px;
                background: linear-gradient(110deg, #2563eb, #1749bd);
                color: #fff;
                border: none;
                border-radius: 11px;
                font-size: 14px;
                font-weight: 750;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 10px;
                box-shadow: 0 8px 20px rgba(37, 99, 235, .2);
                transition: .2s ease;
            }

            .ophelina-pay-button:hover:not(:disabled) {
                transform: translateY(-2px);
                box-shadow: 0 12px 25px rgba(37, 99, 235, .28);
            }

            .ophelina-pay-button:disabled {
                opacity: .65;
                cursor: wait;
            }

            .ophelina-message {
                padding: 12px 14px;
                margin-top: 15px;
                background: #f0f6ff;
                color: #2456a5;
                border-radius: 9px;
                font-size: 12px;
                line-height: 1.5;
            }

            .ophelina-secure-note {
                margin-top: 17px;
                display: flex;
                justify-content: center;
                align-items: center;
                gap: 7px;
                color: #94a3b8;
                font-size: 10px;
            }

            .ophelina-spinner,
            .ophelina-spinner-button {
                border-radius: 50%;
                animation: ophelina-spin .8s linear infinite;
            }

            .ophelina-spinner {
                width: 43px;
                height: 43px;
                border: 3px solid #e5edfa;
                border-top-color: #2563eb;
                margin-bottom: 20px;
            }

            .ophelina-spinner-button {
                width: 17px;
                height: 17px;
                border: 2px solid rgba(255,255,255,.4);
                border-top-color: #fff;
            }

            .ophelina-state-card {
                max-width: 450px;
                min-height: 300px;
                padding: 45px 30px;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-direction: column;
                text-align: center;
            }

            .ophelina-state-card h2 {
                margin: 0 0 8px;
                color: #17345c;
                font-size: 20px;
            }

            .ophelina-state-card p {
                color: #8795a9;
                font-size: 13px;
                line-height: 1.6;
            }

            .ophelina-error-icon {
                width: 43px;
                height: 43px;
                display: grid;
                place-items: center;
                border-radius: 50%;
                background: #fff1f0;
                color: #dc4545;
                font-size: 23px;
                font-weight: 800;
                margin-bottom: 18px;
            }

            .ophelina-footer {
                min-height: 53px;
                padding: 15px 20px;
                border-top: 1px solid #edf0f5;
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 10px;
                color: #9aa6b6;
                font-size: 10px;
            }

            .ophelina-footer span:first-child {
                color: #526783;
                font-weight: 800;
            }

            .ophelina-swal-popup {
                border-radius: 22px !important;
                padding: 30px 25px !important;
                font-family: Inter, system-ui, sans-serif !important;
            }

            .ophelina-swal-button {
                border-radius: 10px !important;
                padding: 13px 25px !important;
                font-size: 13px !important;
                font-weight: 700 !important;
            }

            @keyframes ophelina-spin {
                to {
                    transform: rotate(360deg);
                }
            }

            @media (max-width: 520px) {
                .ophelina-page {
                    padding: 15px 10px;
                }

                .ophelina-card {
                    border-radius: 17px;
                }

                .ophelina-header {
                    padding: 13px 17px;
                }

                .ophelina-content {
                    padding: 25px 18px;
                }

                .ophelina-title h1 {
                    font-size: 23px;
                }

                .ophelina-secure-badge {
                    font-size: 9px;
                }
            }
                            .ophelina-products {
                border: 1px solid #e8edf5;
                border-radius: 13px;
                padding: 18px;
                margin-bottom: 26px;
                background: #fff;
            }

            .ophelina-products h3 {
                margin: 0 0 16px;
                color: #263c59;
                font-size: 16px;
            }

            .ophelina-product-item {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 12px;
                padding: 12px 0;
                border-bottom: 1px solid #edf0f5;
                color: #263c59;
                font-size: 13px;
            }

            .ophelina-product-info {
                display: flex;
                flex-direction: column;
                gap: 5px;
            }

            .ophelina-product-info span {
                color: #8795a9;
                font-size: 12px;
            }

            .ophelina-total {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding-top: 16px;
                margin-top: 5px;
                color: #17345c;
                font-size: 15px;
            }
                
        `
        }</style>
    );
}
