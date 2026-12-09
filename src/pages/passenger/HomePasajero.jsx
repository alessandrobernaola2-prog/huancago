import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Menu,
  ArrowLeft,
  GraduationCap,
  ShoppingBag,
  MapPin,
  Users,
  CreditCard,
  Star,
  ArrowUpDown,
  ShieldCheck,
  Navigation2,
  Car,
  RefreshCw,
  Bell,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import MapaHuancayo from '../../components/map/MapaHuancayo';
import BuscadorLugarModal from '../../components/map/BuscadorLugarModal';
import SidebarDrawer from '../../components/layout/SidebarDrawer';
import BottomNav from '../../components/layout/BottomNav';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';
import {
  LUGARES_HUANCAYO,
  calcularTarifaHuancaGo,
  evaluarCompatibilidadRuta,
} from '../../utils/haversine';
import { supabase, conTimeout } from '../../services/supabaseClient';
import { estaDentroDeHuancayo, geocodificarInverso } from '../../services/routingService';
import { useAuth } from '../../context/authStore';

export default function HomePasajero() {
  const { authUser, usuario, porcentajeComision, porcentajeConductor } = useAuth();

  const [drawerAbierto, setDrawerAbierto] = useState(false);

  const [origen, setOrigen] = useState(LUGARES_HUANCAYO[13]);
  const [destino, setDestino] = useState(null);
  const origenInicializadoGpsRef = useRef(false);
  const funcionPagoCalienteRef = useRef(false);

  const [modalBusqueda, setModalBusqueda] = useState(null);
  const [modoPinMapa, setModoPinMapa] = useState(null);

  const [infoRutaVial, setInfoRutaVial] = useState(null);
  const [asientosReservar, setAsientosReservar] = useState(1);
  const [alertaRutaActiva, setAlertaRutaActiva] = useState(false);

  const [viajesActivosDB, setViajesActivosDB] = useState([]);
  const [cargandoViajes, setCargandoViajes] = useState(false);
  const [viajeSeleccionadoId, setViajeSeleccionadoId] = useState(null);
  const [procesandoPago, setProcesandoPago] = useState(false);
  const [errorPago, setErrorPago] = useState('');

  const obtenerListaViajes = useCallback(async () => {
    const { data, error } = await conTimeout(
      supabase
        .from('viajes')
        .select('*, perfiles:conductor_id(nombres, apellidos, calificacion)')
        .eq('estado', 'activo')
        .gt('asientos_disponibles', 0)
        .order('created_at', { ascending: false })
        .limit(20),
      3500
    );

    if (!error && data) {
      return data;
    }

    const { data: simpleData } = await conTimeout(
      supabase
        .from('viajes')
        .select('*')
        .eq('estado', 'activo')
        .gt('asientos_disponibles', 0)
        .order('created_at', { ascending: false })
        .limit(20),
      3000
    );
    return simpleData || [];
  }, []);

  const consultarViajesReales = useCallback(async () => {
    setCargandoViajes(true);
    try {
      const lista = await obtenerListaViajes();
      setViajesActivosDB(lista);
    } catch {
      // Mantiene lista previa si falla red temporalmente
    } finally {
      setCargandoViajes(false);
    }
  }, [obtenerListaViajes]);

  useEffect(() => {
    let montado = true;
    obtenerListaViajes()
      .then((lista) => {
        if (montado) setViajesActivosDB(lista);
      })
      .catch(() => {});

    const canal = supabase
      .channel('viajes-produccion-vivo')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'viajes' }, () => {
        obtenerListaViajes()
          .then((lista) => {
            if (montado) setViajesActivosDB(lista);
          })
          .catch(() => {});
      })
      .subscribe();

    // Recibir coordenadas GPS de la flota en tiempo real (< 50 ms vía Broadcast)
    const canalFlota = supabase
      .channel('flota-huancayo-vivo')
      .on('broadcast', { event: 'gps-auto' }, ({ payload }) => {
        if (!montado || !payload?.viaje_id) return;
        setViajesActivosDB((prev) =>
          prev.map((v) =>
            v.id === payload.viaje_id
              ? {
                  ...v,
                  auto_lat_actual: payload.lat,
                  auto_lng_actual: payload.lng,
                  rumbo: payload.rumbo || 0,
                }
              : v
          )
        );
      })
      .subscribe();

    return () => {
      montado = false;
      supabase.removeChannel(canal);
      supabase.removeChannel(canalFlota);
    };
  }, [obtenerListaViajes]);

  // Precalentar la Edge Function crear-preferencia-mp apenas carga el mapa para eliminar cold-start
  useEffect(() => {
    if (funcionPagoCalienteRef.current) return;
    funcionPagoCalienteRef.current = true;
    supabase.functions
      .invoke('crear-preferencia-mp', { body: { action: 'warmup' } })
      .catch(() => {});
  }, []);

  const manejarGpsUsuarioDetectado = useCallback((lectura) => {
    if (origenInicializadoGpsRef.current) return;
    if (lectura?.lat && lectura?.lng && estaDentroDeHuancayo(lectura.lat, lectura.lng)) {
      origenInicializadoGpsRef.current = true;
      geocodificarInverso(lectura.lat, lectura.lng)
        .then((lugarExacto) => {
          if (lugarExacto?.nombre) {
            setOrigen(lugarExacto);
          }
        })
        .catch(() => {});
    }
  }, []);

  const manejarRutaCalculada = useCallback((datos) => {
    setInfoRutaVial(datos);
  }, []);

  const cotizacion = useMemo(() => {
    if (!destino) return null;
    return calcularTarifaHuancaGo(
      origen.lat,
      origen.lng,
      destino.lat,
      destino.lng,
      infoRutaVial?.distanciaKm || null,
      asientosReservar,
      infoRutaVial?.duracionMin || null
    );
  }, [origen, destino, infoRutaVial, asientosReservar]);

  // Solo viajes reales publicados por conductores verificados con asientos suficientes
  const viajesCompatibles = useMemo(() => {
    if (!destino) return [];

    return viajesActivosDB
      .filter((v) => Number(v.asientos_disponibles) >= asientosReservar)
      .map((v) => {
        const evalRuta = evaluarCompatibilidadRuta(v, origen, destino);
        const nombrePerfil = v.perfiles?.nombres
          ? `${v.perfiles.nombres} ${v.perfiles.apellidos || ''}`.trim()
          : v.conductor_nombre || 'Conductor Verificado';

        return {
          ...v,
          conductor_nombre_final: nombrePerfil,
          vehiculo_resumen_final: v.vehiculo_resumen || 'Vehículo Verificado',
          vehiculo_placa_final: v.vehiculo_placa || 'VERIFICADO',
          calificacion_final: Number(v.perfiles?.calificacion || 5.0),
          distanciaRecogidaM: evalRuta.distanciaRecogidaM,
          etiquetaMatch: evalRuta.etiquetaMatch,
          compatible: evalRuta.compatible,
        };
      })
      .filter((v) => v.compatible);
  }, [destino, viajesActivosDB, asientosReservar, origen]);

  const viajeElegido = useMemo(() => {
    if (viajesCompatibles.length === 0) return null;
    return (
      viajesCompatibles.find((o) => o.id === viajeSeleccionadoId) ||
      viajesCompatibles[0]
    );
  }, [viajesCompatibles, viajeSeleccionadoId]);

  const autosEnMapa = useMemo(() => {
    const listaBase = destino ? viajesCompatibles : viajesActivosDB;
    return listaBase.map((c) => ({
      ...c,
      destacado: c.id === viajeElegido?.id,
    }));
  }, [destino, viajesCompatibles, viajeElegido, viajesActivosDB]);

  const intercambiarPuntos = () => {
    if (!destino) return;
    const temp = origen;
    setOrigen(destino);
    setDestino(temp);
    setInfoRutaVial(null);
    setErrorPago('');
  };

  const tarifaUnitariaFinal = useMemo(() => {
    if (viajeElegido?.precio_sugerido) return Number(viajeElegido.precio_sugerido);
    return cotizacion ? cotizacion.tarifaUnitaria : 0;
  }, [viajeElegido, cotizacion]);

  const montoTotalPagar = useMemo(() => {
    return Number((tarifaUnitariaFinal * asientosReservar).toFixed(2));
  }, [tarifaUnitariaFinal, asientosReservar]);

  // Invocación Real a Supabase Edge Function crear-preferencia-mp (Mercado Pago Checkout Pro)
  const pagarYReservarMercadoPago = async () => {
    if (!viajeElegido || !authUser?.id || !cotizacion || procesandoPago) return;

    setProcesandoPago(true);
    setErrorPago('');

    try {
      const { data, error } = await supabase.functions.invoke('crear-preferencia-mp', {
        body: {
          viaje_id: viajeElegido.id,
          conductor_id: viajeElegido.conductor_id,
          destino_nombre: viajeElegido.destino_nombre,
          pasajero_id: authUser.id,
          tarifa_haversine: tarifaUnitariaFinal,
          distancia_km: cotizacion.distanciaKm,
          asientos: asientosReservar,
          punto_recogida: origen.nombre,
          punto_bajada: destino.nombre,
          return_origin: window.location.origin,
        },
      });

      if (error) {
        throw new Error(error.message || 'No se pudo conectar con la pasarela de pagos.');
      }

      if (!data?.init_point) {
        throw new Error(
          data?.error || 'Mercado Pago no devolvió un enlace de pago válido.'
        );
      }

      sessionStorage.setItem(
        'huancago_checkout_pendiente',
        JSON.stringify({
          reserva_id: data.reserva_id,
          viaje_id: viajeElegido.id,
          origen,
          destino,
        })
      );

      // Redirigir al Checkout Pro oficial de Mercado Pago (Tarjetas y Yape)
      window.location.href = data.init_point;
    } catch (err) {
      setErrorPago(err.message);
      setProcesandoPago(false);
    }
  };

  const confirmarPinMapa = useCallback(
    (lugarConfirmado) => {
      if (modoPinMapa === 'origen') {
        origenInicializadoGpsRef.current = true;
        setOrigen(lugarConfirmado);
      }
      if (modoPinMapa === 'destino') setDestino(lugarConfirmado);
      setModoPinMapa(null);
    },
    [modoPinMapa]
  );

  const cancelarPinMapa = useCallback(() => setModoPinMapa(null), []);
  const seleccionarClickMapa = useCallback((lugarClick) => setDestino(lugarClick), []);

  return (
    <div className="relative h-screen w-full max-w-md mx-auto overflow-hidden flex flex-col bg-[#F8FAFC]">
      {/* Barra Superior Flotante con Presencia de Marca */}
      {!modoPinMapa && (
        <div className="absolute top-5 left-4 right-4 z-30 flex items-center justify-between pointer-events-none">
          <div className="pointer-events-auto">
            {!destino ? (
              <button
                type="button"
                onClick={() => setDrawerAbierto(true)}
                className="w-11 h-11 rounded-2xl bg-white shadow-md border border-gray-100 flex items-center justify-center text-gray-800"
              >
                <Menu size={21} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDestino(null);
                  setInfoRutaVial(null);
                  setErrorPago('');
                }}
                className="w-11 h-11 rounded-2xl bg-white shadow-md border border-gray-100 flex items-center justify-center text-gray-800"
              >
                <ArrowLeft size={21} />
              </button>
            )}
          </div>

          {!destino && (
            <div className="pointer-events-auto bg-white/95 backdrop-blur-sm px-3 py-1.5 rounded-2xl shadow-md border border-gray-100">
              <LogoHuancaGo variant="full" size="xs" />
            </div>
          )}
        </div>
      )}

      {/* Mapa Interactivo por Calles Reales */}
      <div className="flex-1 w-full relative min-h-[42%]">
        <MapaHuancayo
          origen={origen}
          destino={destino}
          colorRuta="#00C853"
          vehiculosCercanos={autosEnMapa}
          mostrarMiGps={true}
          onGpsUsuarioDetectado={manejarGpsUsuarioDetectado}
          modoSeleccionMapa={modoPinMapa}
          onConfirmarPuntoMapa={confirmarPinMapa}
          onCancelarSeleccionMapa={cancelarPinMapa}
          permitirClickMapa={!destino}
          onPuntoClickMapa={seleccionarClickMapa}
          onRutaCalculada={manejarRutaCalculada}
        />
      </div>

      {/* PANEL INFERIOR 1: SELECCIÓN DE DESTINO */}
      {!modoPinMapa && !destino && (
        <div className="bg-white rounded-t-[32px] shadow-2xl p-5 pb-24 z-20 -mt-6 border-t border-gray-100 space-y-4">
          <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto" />

          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-gray-900">
                Hola, {usuario?.nombres || 'Estudiante'}
              </h2>
              <p className="text-xs text-gray-400">
                Selecciona tu destino o toca una calle en el mapa
              </p>
            </div>
            <span className="text-[10px] font-extrabold bg-brand-light text-brand-green px-2.5 py-1 rounded-full">
              {viajesActivosDB.length} en ruta
            </span>
          </div>

          <div className="bg-[#F8FAFC] border border-gray-200/80 rounded-3xl p-3.5 space-y-2.5">
            <button
              type="button"
              onClick={() => setModalBusqueda('origen')}
              className="w-full flex items-center justify-between text-left py-1 px-1 hover:bg-white rounded-xl transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-3 h-3 rounded-full bg-gray-900 border-2 border-brand-green shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase text-gray-400">
                    Punto de recogida
                  </span>
                  <span className="block text-sm font-bold text-gray-900 truncate">
                    {origen.nombre}
                  </span>
                </div>
              </div>
              <span className="text-[11px] font-bold text-brand-green shrink-0 pl-2">
                Cambiar
              </span>
            </button>

            <div className="border-t border-gray-200/70" />

            <button
              type="button"
              onClick={() => setModalBusqueda('destino')}
              className="w-full flex items-center justify-between text-left py-1.5 px-1 hover:bg-white rounded-xl transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-3 h-3 rounded-sm bg-red-500 shrink-0" />
                <span className="text-sm font-extrabold text-gray-500 truncate">
                  ¿A qué universidad, avenida o calle vas?
                </span>
              </div>
              <Navigation2 size={16} className="text-brand-green shrink-0" />
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setDestino(LUGARES_HUANCAYO[0])}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#F8FAFC] border border-gray-200 text-xs font-bold text-gray-800 shrink-0 hover:border-brand-green"
            >
              <GraduationCap size={15} className="text-brand-green" />
              <span>U. Continental</span>
            </button>
            <button
              type="button"
              onClick={() => setDestino(LUGARES_HUANCAYO[1])}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#F8FAFC] border border-gray-200 text-xs font-bold text-gray-800 shrink-0 hover:border-brand-green"
            >
              <GraduationCap size={15} className="text-blue-600" />
              <span>UNCP</span>
            </button>
            <button
              type="button"
              onClick={() => setDestino(LUGARES_HUANCAYO[6])}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#F8FAFC] border border-gray-200 text-xs font-bold text-gray-800 shrink-0 hover:border-brand-green"
            >
              <ShoppingBag size={15} className="text-amber-500" />
              <span>Real Plaza</span>
            </button>
            <button
              type="button"
              onClick={() => setDestino(LUGARES_HUANCAYO[8])}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#F8FAFC] border border-gray-200 text-xs font-bold text-gray-800 shrink-0 hover:border-brand-green"
            >
              <MapPin size={15} className="text-red-500" />
              <span>Plaza Constitución</span>
            </button>
          </div>
        </div>
      )}

      {/* PANEL INFERIOR 2: RESERVA Y CHECKOUT PRO MERCADO PAGO */}
      {!modoPinMapa && destino && cotizacion && (
        <div className="bg-white rounded-t-[32px] shadow-2xl p-5 z-20 -mt-6 border-t border-gray-100 space-y-3.5 max-h-[62vh] overflow-y-auto">
          <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto" />

          {/* Resumen Origen / Destino */}
          <div className="bg-[#F8FAFC] border border-gray-200/80 rounded-2xl p-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-1">
              <button
                type="button"
                onClick={() => setModalBusqueda('origen')}
                className="w-full flex items-center gap-2 text-xs font-bold text-gray-800 truncate text-left"
              >
                <span className="w-2 h-2 rounded-full bg-brand-green shrink-0" />
                <span className="truncate">{origen.nombre}</span>
              </button>
              <button
                type="button"
                onClick={() => setModalBusqueda('destino')}
                className="w-full flex items-center gap-2 text-xs font-extrabold text-gray-900 truncate text-left"
              >
                <span className="w-2 h-2 rounded-sm bg-red-500 shrink-0" />
                <span className="truncate">{destino.nombre}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={intercambiarPuntos}
              className="w-9 h-9 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-gray-600 hover:text-gray-900 shrink-0"
              title="Invertir ruta"
            >
              <ArrowUpDown size={15} />
            </button>
          </div>

          {/* Tarjeta de Tarifa Compartida y Asientos */}
          <div className="p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#0F172A] text-brand-green flex items-center justify-center shrink-0">
                  <Car size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-extrabold text-gray-900">
                      Asiento Compartido
                    </h4>
                    <span className="bg-brand-green text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                      -{cotizacion.ahorroPorcentaje}%
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500">
                    {cotizacion.distanciaKm} km • {cotizacion.minutos} min • Ahorras S/{' '}
                    {cotizacion.ahorroSoles.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[11px] text-gray-400 line-through block">
                  S/ {cotizacion.tarifaPrivada.toFixed(2)}
                </span>
                <span className="text-xl font-extrabold text-brand-green">
                  S/ {tarifaUnitariaFinal.toFixed(2)}
                </span>
                <span className="block text-[10px] text-gray-500 font-semibold">
                  por asiento
                </span>
              </div>
            </div>

            <div className="pt-2.5 border-t border-emerald-200/60 flex items-center justify-between">
              <span className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                <Users size={14} className="text-brand-green" />
                <span>Asientos a reservar</span>
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setAsientosReservar(n)}
                    className={`w-8 h-8 rounded-xl text-xs font-extrabold transition-all ${
                      asientosReservar === n
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-white border border-gray-200 text-gray-700'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Lista de Conductores Reales Activos o Estado Sin Conductores */}
          {viajeElegido ? (
            <div className="bg-[#F8FAFC] border border-gray-200/80 rounded-2xl p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-500">
                  Vehículos verificados en ruta ({viajesCompatibles.length})
                </span>
                <span className="text-[10px] font-bold text-gray-500">
                  {porcentajeConductor}% conductor • {porcentajeComision}% app
                </span>
              </div>

              <div className="space-y-1.5">
                {viajesCompatibles.slice(0, 3).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setViajeSeleccionadoId(c.id)}
                    className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                      viajeElegido.id === c.id
                        ? 'bg-white border-[#0F172A] shadow-sm'
                        : 'bg-transparent border-transparent hover:bg-white/70'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-gray-900 truncate">
                          {c.conductor_nombre_final}
                        </span>
                        <span className="flex items-center gap-0.5 text-[11px] font-bold text-amber-500 shrink-0">
                          <Star size={11} className="fill-amber-400" />
                          <span>{c.calificacion_final.toFixed(1)}</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 truncate">
                        {c.vehiculo_resumen_final} • Placa <b>{c.vehiculo_placa_final}</b>
                      </p>
                      <p className="text-[10px] text-brand-green font-bold truncate">
                        {c.etiquetaMatch} • {c.asientos_disponibles} asiento(s) libre(s)
                      </p>
                    </div>
                    <ShieldCheck size={18} className="text-brand-green shrink-0" />
                  </button>
                ))}
              </div>

              {errorPago && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-xs text-red-600 font-semibold flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{errorPago}</span>
                </div>
              )}

              <button
                type="button"
                disabled={procesandoPago}
                onClick={pagarYReservarMercadoPago}
                className="w-full bg-brand-green hover:bg-brand-dark disabled:opacity-60 text-white font-extrabold py-4 px-4 rounded-2xl shadow-md flex items-center justify-center gap-2 text-xs uppercase tracking-wider"
              >
                {procesandoPago ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <CreditCard size={17} />
                )}
                <span>
                  {procesandoPago
                    ? 'Redirigiendo a Mercado Pago...'
                    : `Pagar y Reservar Asiento • S/ ${montoTotalPagar.toFixed(2)}`}
                </span>
              </button>
            </div>
          ) : (
            <div className="bg-[#F8FAFC] border border-gray-200/80 rounded-2xl p-4 space-y-3 text-center">
              <div className="w-10 h-10 rounded-2xl bg-gray-200/70 text-gray-600 flex items-center justify-center mx-auto">
                <Car size={20} />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-gray-900">
                  Sin conductores activos en este trayecto ahora
                </h4>
                <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">
                  Los viajes aparecen en tiempo real apenas un conductor verificado publica su salida hacia esta zona.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={cargandoViajes}
                  onClick={consultarViajesReales}
                  className="py-3 rounded-xl bg-white border border-gray-200 text-gray-800 font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <RefreshCw size={14} className={cargandoViajes ? 'animate-spin' : ''} />
                  <span>Actualizar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAlertaRutaActiva(!alertaRutaActiva)}
                  className={`py-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 ${
                    alertaRutaActiva
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-brand-green text-white'
                  }`}
                >
                  <Bell size={14} />
                  <span>{alertaRutaActiva ? 'Alerta activa' : 'Notificarme'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <BuscadorLugarModal
        abierto={Boolean(modalBusqueda)}
        titulo={
          modalBusqueda === 'origen'
            ? '¿Dónde te recogemos?'
            : '¿A qué calle o lugar vas?'
        }
        valorActual={modalBusqueda === 'origen' ? origen : destino}
        onClose={() => setModalBusqueda(null)}
        onSelectLugar={(lugar) => {
          if (modalBusqueda === 'origen') {
            origenInicializadoGpsRef.current = true;
            setOrigen(lugar);
          }
          if (modalBusqueda === 'destino') setDestino(lugar);
          setModalBusqueda(null);
        }}
        onElegirEnMapa={() => setModoPinMapa(modalBusqueda)}
      />

      {!destino && !modoPinMapa && (
        <BottomNav rol="pasajero" onOpenDrawer={() => setDrawerAbierto(true)} />
      )}

      <SidebarDrawer
        abierto={drawerAbierto}
        onClose={() => setDrawerAbierto(false)}
        rolActual="pasajero"
      />
    </div>
  );
}
