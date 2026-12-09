import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Radio,
  Users,
  CheckCircle2,
  XCircle,
  Phone,
  MessageCircle,
  Loader2,
  AlertCircle,
  Navigation,
} from 'lucide-react';
import MapaHuancayo from '../../components/map/MapaHuancayo';
import { supabase } from '../../services/supabaseClient';
import {
  iniciarVigilanciaGps,
  crearEmisorGpsConductor,
} from '../../services/gpsTrackingService';
import { useAuth } from '../../context/authStore';

export default function EnRutaConductor() {
  const { viajeId } = useParams();
  const navigate = useNavigate();
  const { authUser } = useAuth();

  const [viaje, setViaje] = useState(null);
  const [pasajerosAbordo, setPasajerosAbordo] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [lecturaGps, setLecturaGps] = useState(null);
  const [errorGps, setErrorGps] = useState('');
  const [procesandoEstado, setProcesandoEstado] = useState(false);

  const consultarDatosRuta = useCallback(async () => {
    if (!viajeId) return null;
    const [viajeRes, reservasRes] = await Promise.all([
      supabase.from('viajes').select('*').eq('id', viajeId).maybeSingle(),
      supabase
        .from('reservas')
        .select('*, perfiles:pasajero_id(nombres, apellidos, telefono)')
        .eq('viaje_id', viajeId)
        .eq('estado_pago', 'aprobado')
        .order('created_at', { ascending: true }),
    ]);

    return {
      viajeData: viajeRes?.data || null,
      reservasData: reservasRes?.data || [],
    };
  }, [viajeId]);

  useEffect(() => {
    let montado = true;

    consultarDatosRuta()
      .then((res) => {
        if (!montado || !res) return;
        setViaje(res.viajeData);
        setPasajerosAbordo(res.reservasData);
      })
      .finally(() => {
        if (montado) setCargando(false);
      });

    if (!viajeId) {
      return () => {
        montado = false;
      };
    }

    // Escuchar nuevas reservas pagadas en vivo y cambios de asientos
    const canalDatos = supabase
      .channel(`conductor-manifiesto-${viajeId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'reservas',
          filter: `viaje_id=eq.${viajeId}`,
        },
        () => {
          consultarDatosRuta().then((res) => {
            if (montado && res) {
              setViaje(res.viajeData);
              setPasajerosAbordo(res.reservasData);
            }
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'viajes',
          filter: `id=eq.${viajeId}`,
        },
        (payload) => {
          if (montado && payload?.new) {
            setViaje(payload.new);
          }
        }
      )
      .subscribe();

    return () => {
      montado = false;
      supabase.removeChannel(canalDatos);
    };
  }, [viajeId, consultarDatosRuta]);

  // Transmisión continua de GPS en tiempo real (WebSocket Broadcast + Persistencia BD)
  useEffect(() => {
    if (!viajeId || !authUser?.id) return;
    if (viaje && (viaje.estado === 'completado' || viaje.estado === 'cancelado')) {
      return;
    }

    const emisor = crearEmisorGpsConductor(viajeId, authUser.id);

    const detenerGps = iniciarVigilanciaGps({
      onPosicion: (lectura) => {
        setErrorGps('');
        setLecturaGps(lectura);
        emisor.emitir(lectura);
      },
      onError: (msg) => {
        setErrorGps(msg);
      },
    });

    return () => {
      detenerGps();
      emisor.cerrar();
    };
  }, [viajeId, authUser, viaje]);

  const actualizarEstadoRuta = async (nuevoEstado) => {
    if (!viaje?.id || procesandoEstado) return;
    setProcesandoEstado(true);
    try {
      await supabase
        .from('viajes')
        .update({ estado: nuevoEstado })
        .eq('id', viaje.id);
      navigate('/conductor/rutas', { replace: true });
    } finally {
      setProcesandoEstado(false);
    }
  };

  if (cargando) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 max-w-md mx-auto gap-3">
        <Loader2 size={28} className="text-brand-green animate-spin" />
        <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
          Iniciando navegación GPS en vivo...
        </span>
      </div>
    );
  }

  if (!viaje) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] p-6 max-w-md mx-auto flex flex-col items-center justify-center text-center space-y-4">
        <p className="text-sm font-extrabold text-gray-800">
          La ruta solicitada no fue encontrada.
        </p>
        <button
          type="button"
          onClick={() => navigate('/conductor/rutas')}
          className="px-5 py-3 rounded-2xl bg-[#0F172A] text-white text-xs font-extrabold"
        >
          Volver a Mis Salidas
        </button>
      </div>
    );
  }

  const posAutoActual = lecturaGps
    ? [lecturaGps.lat, lecturaGps.lng]
    : viaje.auto_lat_actual && viaje.auto_lng_actual
    ? [Number(viaje.auto_lat_actual), Number(viaje.auto_lng_actual)]
    : [Number(viaje.origen_lat), Number(viaje.origen_lng)];

  const origenDinamico = {
    nombre: lecturaGps ? 'Tu posición actual' : viaje.origen_nombre,
    lat: posAutoActual[0],
    lng: posAutoActual[1],
  };

  const destinoObj = {
    nombre: viaje.destino_nombre,
    lat: Number(viaje.destino_lat),
    lng: Number(viaje.destino_lng),
  };

  const asientosTotales = Number(viaje.asientos_totales || 4);
  const asientosLibres = Number(viaje.asientos_disponibles || 0);
  const asientosOcupados = Math.max(0, asientosTotales - asientosLibres);

  return (
    <div className="relative h-screen w-full max-w-md mx-auto overflow-hidden flex flex-col bg-[#F8FAFC]">
      {/* Barra superior flotante con indicador de transmisión GPS en vivo */}
      <div className="absolute top-5 left-4 right-4 z-30 flex items-center justify-between pointer-events-none">
        <button
          type="button"
          onClick={() => navigate('/conductor/rutas')}
          className="pointer-events-auto w-11 h-11 rounded-2xl bg-white shadow-md border border-gray-100 flex items-center justify-center text-gray-800"
        >
          <ArrowLeft size={20} />
        </button>

        <div className="pointer-events-auto bg-[#0F172A]/95 backdrop-blur-sm text-white px-3.5 py-2 rounded-2xl shadow-lg flex items-center gap-2">
          <Radio
            size={15}
            className={lecturaGps ? 'text-brand-green animate-pulse' : 'text-amber-400'}
          />
          <div className="text-[11px] leading-tight">
            <span className="font-extrabold block">
              {lecturaGps ? 'GPS EN VIVO ACTIVO' : 'CONECTANDO GPS...'}
            </span>
            {lecturaGps && (
              <span className="text-[10px] text-slate-300">
                ±{lecturaGps.precision}m • {lecturaGps.velocidadKmh} km/h
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Mapa en tiempo real con interpolación a 60 FPS y seguimiento de cámara */}
      <div className="flex-1 w-full">
        <MapaHuancayo
          origen={origenDinamico}
          destino={destinoObj}
          colorRuta="#2563EB"
          posicionAutoVivo={posAutoActual}
          rumboAutoVivo={lecturaGps?.rumbo ?? null}
          etiquetaAutoVivo={`${asientosLibres} libres`}
          seguirAutoVivo={true}
          mostrarMiGps={false}
          mostrarResumenSuperior={false}
        />
      </div>

      {/* Panel inferior de control de ruta y pasajeros a bordo */}
      <div className="bg-white rounded-t-[32px] shadow-2xl p-5 z-20 -mt-6 border-t border-gray-100 space-y-4 max-h-[54vh] overflow-y-auto">
        <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto" />

        {errorGps && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{errorGps}</span>
          </div>
        )}

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
              <Navigation size={11} />
              <span>Transmitiendo ubicación a pasajeros</span>
            </span>
            <h2 className="text-lg font-extrabold text-gray-900 truncate mt-1">
              Hacia {viaje.destino_nombre}
            </h2>
          </div>

          <div className="text-right shrink-0">
            <span className="text-base font-extrabold text-brand-green block">
              {asientosOcupados}/{asientosTotales}
            </span>
            <span className="text-[10px] text-gray-400 font-bold uppercase">
              Asientos
            </span>
          </div>
        </div>

        {/* Lista en vivo de pasajeros con pago aprobado */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
              <Users size={13} className="text-brand-green" />
              <span>Pasajeros confirmados ({pasajerosAbordo.length})</span>
            </span>
          </div>

          {pasajerosAbordo.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-gray-100 text-center text-xs text-gray-500">
              Esperando reservas. Cuando un pasajero pague su asiento, aparecerá aquí al instante con su PIN de abordaje.
            </div>
          ) : (
            <div className="space-y-2">
              {pasajerosAbordo.map((r) => {
                const nombrePasajero = r.perfiles?.nombres
                  ? `${r.perfiles.nombres} ${r.perfiles.apellidos || ''}`.trim()
                  : 'Pasajero Verificado';
                const tel = r.perfiles?.telefono || '';

                return (
                  <div
                    key={r.id}
                    className="p-3 rounded-2xl bg-[#F8FAFC] border border-gray-200/70 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-extrabold text-gray-900 truncate">
                          {nombrePasajero}
                        </p>
                        <span className="px-2 py-0.5 rounded bg-[#0F172A] text-brand-green font-mono text-[10px] font-black shrink-0">
                          PIN {r.codigo_abordaje || 'OK'}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 truncate mt-0.5">
                        {r.asientos_reservados || 1} asiento(s) • Sube en{' '}
                        {r.punto_recogida || viaje.origen_nombre}
                      </p>
                    </div>

                    {tel && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={`https://wa.me/51${tel}`}
                          target="_blank"
                          rel="noreferrer"
                          className="w-8 h-8 rounded-xl bg-brand-light text-brand-green flex items-center justify-center"
                        >
                          <MessageCircle size={15} />
                        </a>
                        <a
                          href={`tel:+51${tel}`}
                          className="w-8 h-8 rounded-xl bg-white border border-gray-200 text-gray-700 flex items-center justify-center"
                        >
                          <Phone size={15} />
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Acciones de cierre de ruta */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={procesandoEstado}
            onClick={() => actualizarEstadoRuta('completado')}
            className="py-3.5 rounded-2xl bg-brand-green hover:bg-brand-dark text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 size={15} />
            <span>Finalizar Viaje</span>
          </button>
          <button
            type="button"
            disabled={procesandoEstado}
            onClick={() => actualizarEstadoRuta('cancelado')}
            className="py-3.5 rounded-2xl bg-red-50 hover:bg-red-100 text-red-600 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
          >
            <XCircle size={15} />
            <span>Cancelar Ruta</span>
          </button>
        </div>
      </div>
    </div>
  );
}
