import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Smartphone,
  RefreshCw,
  Percent,
  FileCheck2,
  ExternalLink,
  Wallet,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import { useAuth } from '../../context/authStore';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';

export default function PanelAdmin() {
  const navigate = useNavigate();
  const {
    porcentajeComision,
    porcentajeConductor,
    actualizarComisionGlobal,
  } = useAuth();

  const [pestana, setPestana] = useState('expedientes'); // 'expedientes' | 'comision' | 'retiros'
  const [conductores, setConductores] = useState([]);
  const [solicitudesRetiro, setSolicitudesRetiro] = useState([]);
  const [cargando, setCargando] = useState(false);

  // Estado de Comisión Dinámica
  const [inputComisionEditado, setInputComisionEditado] = useState(null);
  const inputComision =
    inputComisionEditado !== null ? inputComisionEditado : String(porcentajeComision);
  const setInputComision = (val) => setInputComisionEditado(val);
  const [guardandoComision, setGuardandoComision] = useState(false);
  const [mensajeAdmin, setMensajeAdmin] = useState('');
  const [errorAdmin, setErrorAdmin] = useState('');

  // Estado de rechazo con observación
  const [rechazoIdActivo, setRechazoIdActivo] = useState(null);
  const [textoMotivoRechazo, setTextoMotivoRechazo] = useState('');

  const consultarDatosConsola = useCallback(async () => {
    const [perfilesRes, vehiculosRes, retirosRes] = await Promise.all([
      supabase
        .from('perfiles')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase.from('vehiculos').select('*'),
      supabase
        .from('retiros')
        .select('*, perfiles:conductor_id(nombres, apellidos, correo)')
        .order('created_at', { ascending: false }),
    ]);

    const mapaVehiculos = new Map();
    (vehiculosRes?.data || []).forEach((v) => {
      mapaVehiculos.set(v.conductor_id, v);
    });

    const listaConductores = (perfilesRes?.data || [])
      .filter(
        (p) =>
          p.rol_actual === 'conductor' ||
          Boolean(p.licencia_conducir) ||
          Boolean(p.doc_dni_url) ||
          mapaVehiculos.has(p.id)
      )
      .map((p) => ({
        ...p,
        vehiculo: mapaVehiculos.get(p.id) || null,
      }));

    return {
      conductores: listaConductores,
      retiros: retirosRes?.data || [],
    };
  }, []);

  const cargarDatosAdmin = useCallback(async () => {
    setCargando(true);
    setErrorAdmin('');
    try {
      const res = await consultarDatosConsola();
      setConductores(res.conductores);
      setSolicitudesRetiro(res.retiros);
    } catch (err) {
      setErrorAdmin(err.message);
    } finally {
      setCargando(false);
    }
  }, [consultarDatosConsola]);

  useEffect(() => {
    let montado = true;
    consultarDatosConsola()
      .then((res) => {
        if (!montado) return;
        setConductores(res.conductores);
        setSolicitudesRetiro(res.retiros);
      })
      .catch((err) => {
        if (montado) setErrorAdmin(err.message);
      });
    return () => {
      montado = false;
    };
  }, [consultarDatosConsola]);

  // Abrir documento subido en bucket documentos-conductores (soporta URL pública o ruta relativa firmada)
  const abrirDocumentoConductor = async (valorUrl) => {
    if (!valorUrl || valorUrl === 'registrado') return;
    if (valorUrl.startsWith('http://') || valorUrl.startsWith('https://')) {
      window.open(valorUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    const { data } = await supabase.storage
      .from('documentos-conductores')
      .createSignedUrl(valorUrl, 300);

    if (data?.signedUrl) {
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const aprobarExpedienteConductor = async (conductorId) => {
    setMensajeAdmin('');
    setErrorAdmin('');

    const { error } = await supabase
      .from('perfiles')
      .update({
        estado_expediente: 'verificado',
        conductor_habilitado: true,
        motivo_rechazo: null,
      })
      .eq('id', conductorId);

    if (error) {
      setErrorAdmin(`No se pudo aprobar el expediente: ${error.message}`);
    } else {
      setMensajeAdmin('Expediente aprobado. El conductor ya puede publicar rutas activas.');
      cargarDatosAdmin();
    }
  };

  const rechazarExpedienteConductor = async (conductorId) => {
    setMensajeAdmin('');
    setErrorAdmin('');

    const motivo =
      textoMotivoRechazo.trim() ||
      'Documentos ilegibles o vencidos. Por favor vuelve a subirlos.';

    const { error } = await supabase
      .from('perfiles')
      .update({
        estado_expediente: 'rechazado',
        conductor_habilitado: false,
        motivo_rechazo: motivo,
      })
      .eq('id', conductorId);

    if (error) {
      setErrorAdmin(`No se pudo rechazar el expediente: ${error.message}`);
    } else {
      setRechazoIdActivo(null);
      setTextoMotivoRechazo('');
      setMensajeAdmin('Expediente marcado como observado/rechazado.');
      cargarDatosAdmin();
    }
  };

  const guardarNuevaComision = async (e) => {
    e.preventDefault();
    setMensajeAdmin('');
    setErrorAdmin('');

    const valor = Number(inputComision);
    if (Number.isNaN(valor) || valor < 0 || valor > 50) {
      setErrorAdmin('El porcentaje de comisión debe estar entre 0% y 50%.');
      return;
    }

    setGuardandoComision(true);
    try {
      await actualizarComisionGlobal(valor);
      setMensajeAdmin(
        `Comisión actualizada en tiempo real a ${valor.toFixed(2)}% para toda la plataforma.`
      );
    } catch (err) {
      setErrorAdmin(`Error actualizando public.configuracion: ${err.message}`);
    } finally {
      setGuardandoComision(false);
    }
  };

  const liquidarRetiro = async (retiro) => {
    setMensajeAdmin('');
    setErrorAdmin('');

    const { error } = await supabase
      .from('retiros')
      .update({
        estado: 'completado',
        procesado_at: new Date().toISOString(),
      })
      .eq('id', retiro.id);

    if (error) {
      setErrorAdmin(`Error al liquidar retiro: ${error.message}`);
    } else {
      setMensajeAdmin(
        `Liquidación de S/ ${Number(retiro.monto).toFixed(2)} vía ${
          retiro.metodo_cobro
        } confirmada.`
      );
      cargarDatosAdmin();
    }
  };

  const expedientesEnRevision = conductores.filter(
    (c) => c.estado_expediente !== 'verificado'
  ).length;
  const retirosPendientesTotal = solicitudesRetiro
    .filter((s) => s.estado === 'pendiente')
    .reduce((acc, s) => acc + Number(s.monto || 0), 0);

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 max-w-md mx-auto pb-16">
      {/* Cabecera */}
      <div className="flex items-center justify-between mb-5">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="w-10 h-10 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-800"
        >
          <ArrowLeft size={19} />
        </button>
        <LogoHuancaGo variant="full" size="sm" />
        <button
          type="button"
          onClick={cargarDatosAdmin}
          className="w-10 h-10 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-600"
          title="Actualizar consola"
        >
          <RefreshCw size={16} className={cargando ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Resumen Superior */}
      <div className="bg-[#0F172A] text-white p-5 rounded-3xl mb-5 space-y-3">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-brand-green">
          CONSOLA ADMINISTRATIVA DE PRODUCCIÓN
        </span>
        <div className="grid grid-cols-3 gap-2 pt-1 text-center divide-x divide-slate-800">
          <div>
            <span className="text-lg font-extrabold text-white block">
              {expedientesEnRevision}
            </span>
            <span className="text-[10px] text-slate-400">Por verificar</span>
          </div>
          <div>
            <span className="text-lg font-extrabold text-brand-green block">
              {porcentajeComision}%
            </span>
            <span className="text-[10px] text-slate-400">Comisión App</span>
          </div>
          <div>
            <span className="text-lg font-extrabold text-amber-400 block">
              S/ {retirosPendientesTotal.toFixed(0)}
            </span>
            <span className="text-[10px] text-slate-400">Por liquidar</span>
          </div>
        </div>
      </div>

      {/* Pestañas de Administración */}
      <div className="grid grid-cols-3 bg-gray-200/70 p-1 rounded-2xl mb-5 text-xs font-bold">
        <button
          type="button"
          onClick={() => setPestana('expedientes')}
          className={`py-2.5 rounded-xl flex items-center justify-center gap-1 transition-all ${
            pestana === 'expedientes'
              ? 'bg-white text-gray-900 shadow-sm font-extrabold'
              : 'text-gray-500'
          }`}
        >
          <FileCheck2 size={14} />
          <span>Expedientes</span>
        </button>
        <button
          type="button"
          onClick={() => setPestana('comision')}
          className={`py-2.5 rounded-xl flex items-center justify-center gap-1 transition-all ${
            pestana === 'comision'
              ? 'bg-white text-gray-900 shadow-sm font-extrabold'
              : 'text-gray-500'
          }`}
        >
          <Percent size={14} />
          <span>Comisión</span>
        </button>
        <button
          type="button"
          onClick={() => setPestana('retiros')}
          className={`py-2.5 rounded-xl flex items-center justify-center gap-1 transition-all ${
            pestana === 'retiros'
              ? 'bg-white text-gray-900 shadow-sm font-extrabold'
              : 'text-gray-500'
          }`}
        >
          <Wallet size={14} />
          <span>Retiros</span>
        </button>
      </div>

      {mensajeAdmin && (
        <div className="mb-4 p-3.5 rounded-2xl bg-brand-light border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-start gap-2">
          <CheckCircle2 size={15} className="text-brand-green shrink-0 mt-0.5" />
          <span>{mensajeAdmin}</span>
        </div>
      )}

      {errorAdmin && (
        <div className="mb-4 p-3.5 rounded-2xl bg-red-50 border border-red-100 text-xs font-semibold text-red-600 flex items-start gap-2">
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span>{errorAdmin}</span>
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 1: REVISIÓN Y APROBACIÓN DE EXPEDIENTES DE CONDUCTORES
      ===================================================================== */}
      {pestana === 'expedientes' && (
        <div className="space-y-3.5">
          {conductores.length === 0 ? (
            <div className="bg-white p-8 rounded-3xl border border-gray-100 text-center">
              <p className="text-sm font-bold text-gray-700">
                No hay expedientes de conductores registrados
              </p>
            </div>
          ) : (
            conductores.map((c) => {
              const docsLista = [
                { label: 'DNI', url: c.doc_dni_url },
                { label: 'Licencia', url: c.doc_licencia_url },
                { label: 'SOAT', url: c.doc_soat_url },
                { label: 'Vehículo', url: c.doc_auto_url },
              ];

              return (
                <div
                  key={c.id}
                  className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-gray-900 text-sm truncate">
                        {c.nombres} {c.apellidos}
                      </h3>
                      <p className="text-xs text-gray-500 truncate">
                        DNI {c.dni || '-'} • {c.correo}
                      </p>
                      {c.vehiculo && (
                        <p className="text-xs font-bold text-gray-700 mt-1">
                          {c.vehiculo.marca_modelo} ({c.vehiculo.color}) • Placa{' '}
                          <span className="bg-[#FACC15]/50 px-1.5 py-0.5 rounded font-mono">
                            {c.vehiculo.placa}
                          </span>
                        </p>
                      )}
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase shrink-0 ${
                        c.estado_expediente === 'verificado'
                          ? 'bg-brand-light text-brand-green'
                          : c.estado_expediente === 'rechazado'
                          ? 'bg-red-50 text-red-600'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {c.estado_expediente || 'pendiente'}
                    </span>
                  </div>

                  {/* Enlaces para inspeccionar los 4 documentos subidos */}
                  <div className="grid grid-cols-2 gap-2">
                    {docsLista.map((d) => (
                      <button
                        key={d.label}
                        type="button"
                        disabled={!d.url}
                        onClick={() => abrirDocumentoConductor(d.url)}
                        className={`py-2 px-3 rounded-xl text-[11px] font-bold flex items-center justify-between border ${
                          d.url
                            ? 'bg-[#F8FAFC] border-gray-200 text-gray-800 hover:border-brand-green'
                            : 'bg-gray-50 border-gray-100 text-gray-300 cursor-not-allowed'
                        }`}
                      >
                        <span>{d.label}</span>
                        <ExternalLink size={12} />
                      </button>
                    ))}
                  </div>

                  {/* Controles Aprobar / Rechazar */}
                  {rechazoIdActivo === c.id ? (
                    <div className="space-y-2 pt-1">
                      <input
                        type="text"
                        value={textoMotivoRechazo}
                        onChange={(e) => setTextoMotivoRechazo(e.target.value)}
                        placeholder="Indica el motivo del rechazo u observación..."
                        className="w-full bg-[#F8FAFC] border border-red-200 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => rechazarExpedienteConductor(c.id)}
                          className="py-2.5 rounded-xl bg-red-600 text-white text-xs font-extrabold"
                        >
                          Confirmar Rechazo
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRechazoIdActivo(null);
                            setTextoMotivoRechazo('');
                          }}
                          className="py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-bold"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={c.estado_expediente === 'verificado'}
                        onClick={() => aprobarExpedienteConductor(c.id)}
                        className="py-2.5 rounded-xl bg-brand-green hover:bg-brand-dark disabled:opacity-40 text-white font-extrabold text-xs flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 size={14} />
                        <span>Aprobar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRechazoIdActivo(c.id)}
                        className="py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 font-extrabold text-xs flex items-center justify-center gap-1.5"
                      >
                        <XCircle size={14} />
                        <span>Rechazar</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 2: PARAMETRIZACIÓN DINÁMICA DE LA COMISIÓN DE LA PLATAFORMA
      ===================================================================== */}
      {pestana === 'comision' && (
        <form
          onSubmit={guardarNuevaComision}
          className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-5"
        >
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-green">
              TABLA PUBLIC.CONFIGURACION
            </span>
            <h2 className="text-lg font-extrabold text-gray-900 mt-1">
              Comisión de la Plataforma
            </h2>
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
              Este porcentaje se aplica automáticamente en el Webhook de Mercado Pago, en la función SQL y en el desglose de todas las pantallas.
            </p>
          </div>

          <div className="bg-[#F8FAFC] p-5 rounded-2xl border border-gray-200/70 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase text-gray-400 block">
                  Retención HuancaGo
                </span>
                <span className="text-3xl font-black text-[#0F172A]">
                  {Number(inputComision || 0).toFixed(1)}%
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-bold uppercase text-gray-400 block">
                  Abono al Conductor
                </span>
                <span className="text-3xl font-black text-brand-green">
                  {Math.max(0, 100 - Number(inputComision || 0)).toFixed(1)}%
                </span>
              </div>
            </div>

            <input
              type="range"
              min={0}
              max={35}
              step={0.5}
              value={Number(inputComision || 0)}
              onChange={(e) => setInputComision(e.target.value)}
              className="w-full accent-brand-green"
            />

            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 12, 15].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setInputComision(String(preset))}
                  className={`py-2 rounded-xl text-xs font-extrabold border ${
                    Number(inputComision) === preset
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-gray-700 border-gray-200'
                  }`}
                >
                  {preset}%
                </button>
              ))}
            </div>

            <div>
              <label className="text-[11px] font-bold text-gray-400 uppercase">
                Valor exacto (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="50"
                required
                value={inputComision}
                onChange={(e) => setInputComision(e.target.value)}
                className="w-full mt-1 bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-extrabold focus:outline-none focus:border-brand-green"
              />
            </div>
          </div>

          <div className="text-xs text-gray-500 bg-gray-50 p-3.5 rounded-2xl">
            Actualmente activo en base de datos: <b>{porcentajeComision}% HuancaGo</b> /{' '}
            <b>{porcentajeConductor}% Conductor</b>.
          </div>

          <button
            type="submit"
            disabled={guardandoComision}
            className="w-full bg-brand-green hover:bg-brand-dark disabled:opacity-60 text-white font-extrabold py-4 rounded-2xl text-xs uppercase tracking-wider flex items-center justify-center gap-2"
          >
            {guardandoComision && <Loader2 size={16} className="animate-spin" />}
            <span>Guardar Comisión en Tiempo Real</span>
          </button>
        </form>
      )}

      {/* =====================================================================
          PESTAÑA 3: LIQUIDACIÓN DE RETIROS YAPE / PLIN
      ===================================================================== */}
      {pestana === 'retiros' && (
        <div className="space-y-3">
          {solicitudesRetiro.length === 0 ? (
            <div className="bg-white p-8 rounded-3xl border border-gray-100 text-center space-y-2">
              <p className="text-sm font-extrabold text-gray-800">
                No hay solicitudes de retiro registradas
              </p>
              <p className="text-xs text-gray-400">
                Aquí aparecerán los retiros solicitados por los conductores hacia Yape o Plin.
              </p>
            </div>
          ) : (
            solicitudesRetiro.map((s) => (
              <div
                key={s.id}
                className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-extrabold text-gray-900 text-sm">
                      {s.perfiles?.nombres
                        ? `${s.perfiles.nombres} ${s.perfiles.apellidos || ''}`
                        : 'Conductor'}
                    </h3>
                    <p className="text-xs text-gray-400">{s.perfiles?.correo || ''}</p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                      s.estado === 'completado'
                        ? 'bg-brand-light text-brand-green'
                        : 'bg-amber-50 text-amber-600'
                    }`}
                  >
                    {s.estado}
                  </span>
                </div>

                <div className="flex items-center justify-between bg-[#F8FAFC] p-3 rounded-2xl text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-gray-700">
                    <Smartphone size={15} className="text-purple-600" />
                    <span>
                      {s.metodo_cobro}: {s.telefono_destino}
                    </span>
                  </span>
                  <span className="text-base font-extrabold text-gray-900">
                    S/ {Number(s.monto).toFixed(2)}
                  </span>
                </div>

                {s.estado === 'pendiente' ? (
                  <button
                    type="button"
                    onClick={() => liquidarRetiro(s)}
                    className="w-full py-3 rounded-2xl bg-brand-green hover:bg-brand-dark text-white font-extrabold text-xs uppercase tracking-wider"
                  >
                    Confirmar Transferencia Realizada
                  </button>
                ) : (
                  <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-brand-green py-1">
                    <CheckCircle2 size={15} />
                    <span>Liquidado</span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
