
import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  FaBuilding, FaMapMarkerAlt, FaLock, FaInfoCircle,
  FaEdit, FaSave, FaTimes, FaCalendarAlt, FaLayerGroup
} from "react-icons/fa";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api"
).replace(/\/+$/, "");

const auth = () => ({
  Authorization: `Bearer ${localStorage.getItem("token") || ""}`
});

const negocioVacio = {
  nombre: "", rfc: "", telefono: "",
  codigo_postal: "", descripcion: ""
};

const direccionVacia = {
  numero_exterior: "", numero_interior: "", estado: ""
};

const passwordVacio = {
  password_actual: "",
  password_nueva: "",
  password_nueva_confirmation: ""
};

const normalizar = (datos, plantilla) =>
  Object.fromEntries(
    Object.keys(plantilla).map(k => [k, datos?.[k] ?? ""])
  );

const obtenerError = (error) => {
  const errores = error.response?.data?.errors;
  if (errores) return Object.values(errores).flat().join(" ");
  return error.response?.data?.message ||
    error.message || "Error de conexión con Laravel.";
};

export default function Configuracion() {
  const [datos, setDatos] = useState(negocioVacio);
  const [borrador, setBorrador] = useState(negocioVacio);
  const [negocioId, setNegocioId] = useState(null);
  const [actualizado, setActualizado] = useState("");
  const [editando, setEditando] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [direccion, setDireccion] = useState(direccionVacia);
  const [borradorDireccion, setBorradorDireccion] =
    useState(direccionVacia);
  const [editandoDireccion, setEditandoDireccion] = useState(false);
  const [guardandoDireccion, setGuardandoDireccion] = useState(false);
  const [errorDireccion, setErrorDireccion] = useState("");

  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [password, setPassword] = useState(passwordVacio);
  const [guardandoPassword, setGuardandoPassword] = useState(false);
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    let activo = true;

    async function cargar() {
      try {
        const { data } = await axios.get(
          `${API_URL}/negocios`,
          { headers: auth() }
        );

        const negocios = Array.isArray(data)
          ? data
          : Array.isArray(data?.data) ? data.data : [];

        let usuario = null;
        try {
          usuario = JSON.parse(localStorage.getItem("user") || "null");
        } catch {
          usuario = null;
        }

        const propio = negocios.find(
          n => String(n.iduser) === String(usuario?.id)
        ) || (negocios.length === 1 ? negocios[0] : null);

        if (!propio) {
          throw new Error("No se encontró un negocio asociado.");
        }

        if (!activo) return;

        setNegocioId(propio.id);
        setDatos(normalizar(propio, negocioVacio));
        setBorrador(normalizar(propio, negocioVacio));
        setActualizado(propio.updated_at || "");

        try {
          const respuesta = await axios.get(
            `${API_URL}/negocios/${propio.id}/direccion`,
            { headers: auth() }
          );

          if (!activo) return;

          const dir = normalizar(
            respuesta.data?.direccion,
            direccionVacia
          );

          setDireccion(dir);
          setBorradorDireccion(dir);
        } catch (error) {
          if (activo) setErrorDireccion(obtenerError(error));
        }

      } catch (error) {
        if (activo) setMensaje(obtenerError(error));
      } finally {
        if (activo) setCargando(false);
      }
    }

    cargar();
    return () => { activo = false; };
  }, []);

  const guardarNegocio = async (e) => {
    e.preventDefault();
    if (!negocioId || guardando) return;

    setGuardando(true);
    setMensaje("");

    try {
      const { data } = await axios.put(
        `${API_URL}/negocios/${negocioId}`,
        borrador,
        { headers: auth() }
      );

      const actualizadoNegocio = data.negocio || data;
      const nuevos = normalizar(actualizadoNegocio, negocioVacio);

      setDatos(nuevos);
      setBorrador(nuevos);
      setActualizado(actualizadoNegocio.updated_at || "");
      setEditando(false);
      setMensaje("Información guardada correctamente.");

      window.dispatchEvent(new CustomEvent("negocioActualizado", {
        detail: actualizadoNegocio
      }));
    } catch (error) {
      setMensaje(obtenerError(error));
    } finally {
      setGuardando(false);
    }
  };

  const guardarDireccion = async (e) => {
    e.preventDefault();
    if (!negocioId || guardandoDireccion) return;

    setGuardandoDireccion(true);
    setErrorDireccion("");

    try {
      const { data } = await axios.put(
        `${API_URL}/negocios/${negocioId}/direccion`,
        borradorDireccion,
        { headers: auth() }
      );

      const nuevos = normalizar(data.direccion, direccionVacia);
      setDireccion(nuevos);
      setBorradorDireccion(nuevos);
      setEditandoDireccion(false);
      setMensaje("Dirección actualizada correctamente.");
    } catch (error) {
      setErrorDireccion(obtenerError(error));
    } finally {
      setGuardandoDireccion(false);
    }
  };

  const cambiarPassword = async (e) => {
    e.preventDefault();
    if (guardandoPassword) return;

    if (password.password_nueva !==
        password.password_nueva_confirmation) {
      setMensaje("Las contraseñas nuevas no coinciden.");
      return;
    }

    setGuardandoPassword(true);
    setMensaje("");

    try {
      const { data } = await axios.put(
        `${API_URL}/usuario/cambiar-password`,
        password,
        { headers: auth() }
      );

      setMensaje(data.message || "Contraseña actualizada.");
      setMostrarPassword(false);
      setPassword({ ...passwordVacio });
    } catch (error) {
      setMensaje(obtenerError(error));
    } finally {
      setGuardandoPassword(false);
    }
  };

  const campo = (titulo, nombre, clase = "") => (
    <label className={`ipcfg-field ${clase}`}>
      <span>{titulo}</span>
      {nombre === "descripcion" ? (
        <textarea
          rows={4}
          disabled={!editando}
          value={editando ? borrador[nombre] : datos[nombre]}
          placeholder="Sin información registrada"
          onChange={e => setBorrador({
            ...borrador, [nombre]: e.target.value
          })}
        />
      ) : (
        <input
          disabled={!editando}
          value={editando ? borrador[nombre] : datos[nombre]}
          placeholder="Sin información registrada"
          onChange={e => setBorrador({
            ...borrador, [nombre]: e.target.value
          })}
        />
      )}
    </label>
  );

  const campoDireccion = (titulo, nombre) => (
    <label className="ipcfg-field">
      <span>{titulo}</span>
      <input
        disabled={!editandoDireccion}
        value={editandoDireccion
          ? borradorDireccion[nombre]
          : direccion[nombre]}
        placeholder="Sin información registrada"
        onChange={e => setBorradorDireccion({
          ...borradorDireccion,
          [nombre]: e.target.value
        })}
      />
    </label>
  );

  const fechaBonita = (fecha) => {
    if (!fecha) return "No disponible";
    const d = new Date(fecha);
    return Number.isNaN(d.getTime())
      ? "No disponible"
      : d.toLocaleString("es-MX");
  };

  return (
    <main className="ipcfg-page">
      <style>{`
        .ipcfg-page {
          width:100%; min-height:100vh; padding:28px;
          background:#f5f7fc; color:#17243e;
          font-family:Arial,Helvetica,sans-serif;
          box-sizing:border-box;
        }
        .ipcfg-page * { box-sizing:border-box; }
        .ipcfg-heading { margin-bottom:22px; }
        .ipcfg-heading h1 {
          font-size:26px; font-weight:800;
          color:#0e2a5a; margin:0 0 5px;
        }
        .ipcfg-heading p {
          font-size:12px; color:#7184a3; margin:0;
        }
        .ipcfg-card {
          background:white; border:1px solid #e0e7f1;
          border-radius:14px; padding:18px;
          min-width:0;
        }
        .ipcfg-card-top {
          display:flex; align-items:center;
          justify-content:space-between;
          gap:12px; margin-bottom:16px;
        }
        .ipcfg-title-group {
          display:flex; align-items:center; gap:11px;
        }
        .ipcfg-icon {
          width:34px; height:34px; flex-shrink:0;
          border-radius:10px; background:#e6f0ff;
          color:#1168dd; display:flex;
          align-items:center; justify-content:center;
        }
        .ipcfg-title-group h2 {
          font-size:15px; color:#15233d;
          margin:0; font-weight:750;
        }
        .ipcfg-title-group p {
          font-size:11px; color:#7890b2;
          margin:3px 0 0;
        }
        .ipcfg-form-grid {
          display:grid;
          grid-template-columns:repeat(6,minmax(0,1fr));
          gap:12px 14px;
        }
        .ipcfg-field {
          display:flex; flex-direction:column;
          gap:6px; grid-column:span 2; min-width:0;
        }
        .ipcfg-field.half { grid-column:span 3; }
        .ipcfg-field.full { grid-column:1/-1; }
        .ipcfg-field span {
          font-size:11px; font-weight:650;
          color:#334e7d;
        }
        .ipcfg-field input,
        .ipcfg-field textarea {
          width:100%; min-height:40px;
          padding:10px 12px;
          background:#f8faff;
          border:1px solid #d6e0ef;
          border-radius:9px;
          color:#1e2d46;
          font-family:inherit; font-size:12px;
        }
        .ipcfg-field textarea {
          resize:vertical; min-height:72px;
        }
        .ipcfg-field input:disabled,
        .ipcfg-field textarea:disabled {
          opacity:1; color:#37475f;
          -webkit-text-fill-color:#37475f;
        }
        .ipcfg-btn {
          display:inline-flex; align-items:center;
          justify-content:center; gap:8px;
          padding:9px 12px; border-radius:9px;
          background:#e9f1ff; color:#123d85;
          border:1px solid #cbdaf2;
          font-size:11px; font-weight:750;
          cursor:pointer; font-family:inherit;
        }
        .ipcfg-btn:disabled {
          opacity:.55; cursor:not-allowed;
        }
        .ipcfg-btn-primary {
          background:#0e2a5a;
          border-color:#0e2a5a; color:white;
        }
        .ipcfg-btn-neutral {
          background:white; color:#43536c;
          border-color:#d7e0ed;
        }
        .ipcfg-actions {
          display:flex; justify-content:flex-end;
          gap:10px; margin-top:16px; flex-wrap:wrap;
        }
        .ipcfg-bottom {
          display:grid;
          grid-template-columns:repeat(3,minmax(0,1fr));
          gap:14px; margin-top:16px;
          align-items:start;
        }
        .ipcfg-bottom .ipcfg-card {
          min-height:170px;
        }
        .ipcfg-bottom .ipcfg-form-grid {
          grid-template-columns:1fr;
        }
        .ipcfg-bottom .ipcfg-field {
          grid-column:1/-1;
        }
        .ipcfg-security-btn {
          width:100%; margin-top:20px;
          background:#f5f7fc; min-height:42px;
        }
        .ipcfg-meta-row {
          display:flex; justify-content:space-between;
          align-items:center; gap:10px;
          padding:11px 0;
          border-bottom:1px solid #e6ebf3;
          font-size:11px; color:#4d5d77;
        }
        .ipcfg-meta-row strong {
          color:#1b2a44; text-align:right;
        }
        .ipcfg-message {
          padding:12px 15px; margin-bottom:16px;
          background:#edf5ff; color:#244c7d;
          border:1px solid #d2e4fc;
          border-radius:10px; font-size:12px;
        }
        .ipcfg-error {
          font-size:11px; color:#b42318;
          line-height:1.5;
        }
        .ipcfg-footnote {
          margin-top:16px; font-size:11px;
          color:#77869a;
        }
        @media(max-width:1080px) {
          .ipcfg-bottom {
            grid-template-columns:repeat(2,minmax(0,1fr));
          }
          .ipcfg-bottom .ipcfg-card:last-child {
            grid-column:1/-1;
          }
        }
        @media(max-width:720px) {
          .ipcfg-page { padding:18px 14px; }
          .ipcfg-form-grid {
            grid-template-columns:repeat(2,minmax(0,1fr));
          }
          .ipcfg-field { grid-column:span 1; }
          .ipcfg-field.half { grid-column:span 1; }
          .ipcfg-field.full { grid-column:1/-1; }
          .ipcfg-bottom { grid-template-columns:1fr; }
          .ipcfg-bottom .ipcfg-card:last-child {
            grid-column:auto;
          }
        }
        @media(max-width:470px) {
          .ipcfg-form-grid { grid-template-columns:1fr; }
          .ipcfg-field,.ipcfg-field.half {
            grid-column:1/-1;
          }
          .ipcfg-card-top { flex-wrap:wrap; }
        }
      `}</style>

      <header className="ipcfg-heading">
        <h1>Configuración</h1>
        <p>Administra la información de tu negocio y tu cuenta.</p>
      </header>

      {cargando && (
        <div className="ipcfg-message">
          Cargando información del negocio...
        </div>
      )}

      {mensaje && (
        <div className="ipcfg-message" role="status">
          {mensaje}
        </div>
      )}

      <section className="ipcfg-card">
        <div className="ipcfg-card-top">
          <div className="ipcfg-title-group">
            <div className="ipcfg-icon"><FaBuilding /></div>
            <div>
              <h2>Información del negocio</h2>
              <p>Datos principales de tu establecimiento.</p>
            </div>
          </div>

          {!editando && (
            <button
              className="ipcfg-btn"
              type="button"
              disabled={cargando || !negocioId}
              onClick={() => {
                setBorrador({ ...datos });
                setEditando(true);
              }}
            >
              <FaEdit /> Editar datos
            </button>
          )}
        </div>

        <form onSubmit={guardarNegocio}>
          <div className="ipcfg-form-grid">
            {campo("Nombre comercial", "nombre", "half")}
            {campo("RFC", "rfc", "half")}
            {campo("Teléfono", "telefono")}
            {campo("Código postal", "codigo_postal")}
            {campo("Descripción del negocio", "descripcion", "full")}
          </div>

          {editando && (
            <div className="ipcfg-actions">
              <button
                type="button"
                className="ipcfg-btn ipcfg-btn-neutral"
                onClick={() => {
                  setBorrador({ ...datos });
                  setEditando(false);
                }}
              >
                <FaTimes /> Cancelar
              </button>
              <button
                type="submit"
                disabled={guardando}
                className="ipcfg-btn ipcfg-btn-primary"
              >
                <FaSave />
                {guardando ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          )}
        </form>
      </section>

      <div className="ipcfg-bottom">
        <section className="ipcfg-card">
          <div className="ipcfg-card-top">
            <div className="ipcfg-title-group">
              <div className="ipcfg-icon"><FaMapMarkerAlt /></div>
              <div>
                <h2>Dirección</h2>
                <p>Ubicación registrada del negocio.</p>
              </div>
            </div>

            {!editandoDireccion && (
              <button
                type="button"
                className="ipcfg-btn"
                disabled={!negocioId}
                onClick={() => {
                  setBorradorDireccion({ ...direccion });
                  setEditandoDireccion(true);
                }}
              >
                <FaEdit /> Editar
              </button>
            )}
          </div>

          {errorDireccion && (
            <p className="ipcfg-error">{errorDireccion}</p>
          )}

          <form onSubmit={guardarDireccion}>
            <div className="ipcfg-form-grid">
              {campoDireccion("Número exterior", "numero_exterior")}
              {campoDireccion("Número interior", "numero_interior")}
              {campoDireccion("Estado", "estado")}
            </div>

            {editandoDireccion && (
              <div className="ipcfg-actions">
                <button
                  type="button"
                  className="ipcfg-btn ipcfg-btn-neutral"
                  onClick={() => {
                    setEditandoDireccion(false);
                    setBorradorDireccion({ ...direccion });
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoDireccion}
                  className="ipcfg-btn ipcfg-btn-primary"
                >
                  <FaSave />
                  {guardandoDireccion ? "Guardando..." : "Guardar"}
                </button>
              </div>
            )}
          </form>
        </section>

        <section className="ipcfg-card">
          <div className="ipcfg-card-top">
            <div className="ipcfg-title-group">
              <div className="ipcfg-icon"><FaLock /></div>
              <div>
                <h2>Seguridad</h2>
                <p>Administra el acceso a tu cuenta.</p>
              </div>
            </div>
          </div>

          {!mostrarPassword ? (
            <button
              type="button"
              className="ipcfg-btn ipcfg-security-btn"
              onClick={() => setMostrarPassword(true)}
            >
              <FaLock /> Cambiar contraseña
            </button>
          ) : (
            <form onSubmit={cambiarPassword}>
              <div className="ipcfg-form-grid">
                {[
                  ["Contraseña actual", "password_actual"],
                  ["Nueva contraseña", "password_nueva"],
                  ["Confirmar contraseña", "password_nueva_confirmation"]
                ].map(([titulo, nombre]) => (
                  <label key={nombre} className="ipcfg-field">
                    <span>{titulo}</span>
                    <input
                      type="password"
                      required
                      minLength={nombre === "password_actual" ? 1 : 8}
                      autoComplete={nombre === "password_actual"
                        ? "current-password"
                        : "new-password"}
                      value={password[nombre]}
                      onChange={e => setPassword({
                        ...password,
                        [nombre]: e.target.value
                      })}
                    />
                  </label>
                ))}
              </div>

              <div className="ipcfg-actions">
                <button
                  type="button"
                  className="ipcfg-btn ipcfg-btn-neutral"
                  onClick={() => {
                    setMostrarPassword(false);
                    setPassword({ ...passwordVacio });
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoPassword}
                  className="ipcfg-btn ipcfg-btn-primary"
                >
                  <FaSave />
                  {guardandoPassword
                    ? "Guardando..."
                    : "Actualizar contraseña"}
                </button>
              </div>
            </form>
          )}
        </section>

        <section className="ipcfg-card">
          <div className="ipcfg-card-top">
            <div className="ipcfg-title-group">
              <div className="ipcfg-icon"><FaInfoCircle /></div>
              <div>
                <h2>Acerca de este negocio</h2>
                <p>Información de control y actualización.</p>
              </div>
            </div>
          </div>

          <div className="ipcfg-meta-row">
            <span><FaCalendarAlt /> Última actualización</span>
            <strong>{fechaBonita(actualizado)}</strong>
          </div>

          <div className="ipcfg-meta-row">
            <span><FaLayerGroup /> ID del negocio</span>
            <strong>{negocioId ?? "No disponible"}</strong>
          </div>
        </section>
      </div>

      <p className="ipcfg-footnote">
        Información sincronizada con Laravel.
      </p>
    </main>
  );
}
