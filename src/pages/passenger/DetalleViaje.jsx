import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldCheck,
  Phone,
  MessageCircle,
  Users,
  Star,
  CheckCircle2,
  Car,
  Loader2,
} from 'lucide-react';
import MapaHuancayo from '../../components/map/MapaHuancayo';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';
import { supabase } from '../../services/supabaseClient';
import { useAuth } from '../../context/authStore';

export default function DetalleViaje() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { authUser } = useAuth();

  const reservaIdParam = searchParams.get('reserva_id');

  const [reserva, setReserva] = useState(null);
  const [viaje, setViaje] = useState(null);
  const [conductorPerfil, setConductorPerfil] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [viajeConcluidoUI, setViajeConcluidoUI] = useState(false);
  const [estrellas, setEstrellas] = useState(5);

  useEffect(() => {
    let montado = true;

    const cargarReservaActiva = async () => {
      if (!authUser?.id) return;
      setCargando(true);
      try {
        let query = supabase
          .from('reservas')
          .select('*, viajes(*)')
          .eq('pasajero_id', authUser.id)
          .eq('estado_pago', 'aprobado')
          .order('created_at', { ascending: false })
          .limit(1);

        if (reservaIdParam) {
          query = supabase
            .from('reservas')
            .select('*, viajes(*)')
            .eq('id', reservaIdParam)
            .limit(1);
        }

        const { data } = await query;
        const item = data?.[0] || null;

        if (!montado) return;
        setReserva(item);
        setViaje(item?.viajes || null);

        if (item?.viajes?.conductor_id) {
          const { data: perf } = await supabase
            .from('perfiles')
            .select('nombres, apellidos, telefono, calificacion')
            .eq('id', item.viajes.conductor_id)
            .maybeSingle();
          if (montado) setConductorPerfil(perf || null);
        }
      } finally {
        if (montado) setCargando(false);
      }
    };

    cargarReservaActiva();

    return () => {
      montado = false;
    };
  }, [authUser, reservaIdParam]);

  // Suscripción en tiempo real a la posición GPS del auto en public.viajes
  useEffect(() => {
    if (!viaje?.id) return;

    const canal = supabase
      .channel(`seguimiento-viaje-${viaje.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'viajes',
          filter: `id=eq.${viaje.id}`,
        },
        (payload) => {
          if (payload?.new) {
            setViaje(payload.new);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [viaje?.id]);

  const guardarCalificacion = async () => {
    if (conductorPerfil && viaje?.conductor_id) {
      const promedioActual = Number(conductorPerfil.calificacion || 5.0);
      const nuevoPromedio = Number(((promedioActual + estrellas) / 2).toFixed(2));
      await supabase
        .from('perfiles')
        .update({ calificacion: nuevoPromedio })
        .eq('id', viaje.conductor_id);
    }
    navigate('/pasajero/rutas');
  };

  if (cargando) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 max-w-md mx-auto gap-3">
        <Loader2 size={28} className="text-brand-green animate-spin" />
        <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
          Cargando datos del viaje...
        </span>
      </div>
    );
  }

  if (!reserva || !viaje) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] p-6 max-w-md mx-auto flex flex-col items-center justify-center text-center space-y-4">
        <LogoHuancaGo variant="iconOnly" size="lg" />
        <div className="w-14 h-14 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center">
          <Car size={28} />
        </div>
        <h2 className="text-lg font-extrabold text-gray-900">
          No tienes un viaje activo en curso
        </h2>
        <p className="text-xs text-gray-500 max-w-xs leading-relaxed">
          Selecciona un trayecto en el mapa y reserva tu asiento con Mercado Pago para ver el seguimiento en tiempo real.
        </p>
        <button
          type="button"
          onClick={() => navigate('/pasajero/inicio')}
          className="bg-brand-green text-white font-extrabold text-xs uppercase tracking-wider px-6 py-3.5 rounded-2xl"
        >
          Ir al mapa de rutas
        </button>
      </div>
    );
  }

  const puntoOrigen = {
    nombre: viaje.origen_nombre,
    lat: Number(viaje.origen_lat),
    lng: Number(viaje.origen_lng),
  };
  const puntoDestino = {
    nombre: viaje.destino_nombre,
    lat: Number(viaje.destino_lat),
    lng: Number(viaje.destino_lng),
  };
  const posicionAuto =
    viaje.auto_lat_actual && viaje.auto_lng_actual
      ? [Number(viaje.auto_lat_actual), Number(viaje.auto_lng_actual)]
      : [puntoOrigen.lat, puntoOrigen.lng];

  const nombreConductor = conductorPerfil?.nombres
    ? `${conductorPerfil.nombres} ${conductorPerfil.apellidos || ''}`.trim()
    : viaje.conductor_nombre || 'Conductor Verificado';
  const telefonoConductor = conductorPerfil?.telefono || '';

  return (
    <div className="relative h-screen w-full max-w-md mx-auto overflow-hidden flex flex-col bg-[#F8FAFC]">
      <div className="absolute top-5 left-4 z-30">
        <button
          type="button"
          onClick={() => navigate('/pasajero/inicio')}
          className="w-11 h-11 rounded-2xl bg-white shadow-md border border-gray-100 flex items-center justify-center text-gray-800"
        >
          <ArrowLeft size={20} />
        </button>
      </div>

      <div className="flex-1 w-full">
        <MapaHuancayo
          origen={puntoOrigen}
          destino={puntoDestino}
          colorRuta="#00C853"
          posicionAutoVivo={posicionAuto}
        />
      </div>

      <div className="bg-white rounded-t-[32px] shadow-2xl p-5 z-20 -mt-6 border-t border-gray-100 space-y-4 max-h-[60vh] overflow-y-auto">
        <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto" />

        {!viajeConcluidoUI && viaje.estado !== 'completado' ? (
          <>
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-brand-green bg-brand-light px-2.5 py-1 rounded-full">
                  Reserva Confirmada
                </span>
                <h2 className="text-lg font-extrabold text-gray-900 mt-1.5">
                  Hacia {viaje.destino_nombre}
                </h2>
              </div>

              <div className="bg-[#0F172A] text-white px-3.5 py-2 rounded-2xl text-center">
                <span className="block text-[9px] font-bold uppercase text-gray-400">
                  PIN ABORDAJE
                </span>
                <span className="font-mono text-base font-black tracking-widest text-brand-green">
                  {reserva.codigo_abordaje || 'ACTIVO'}
                </span>
              </div>
            </div>

            <div className="bg-[#F8FAFC] border border-gray-100 rounded-2xl p-3.5 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-extrabold text-gray-900">
                    {nombreConductor}
                  </h3>
                  <span className="flex items-center gap-0.5 text-xs font-bold text-amber-500">
                    <Star size={12} className="fill-amber-400" />
                    <span>{Number(conductorPerfil?.calificacion || 5.0).toFixed(1)}</span>
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  {viaje.vehiculo_resumen || 'Vehículo Verificado'}
                </p>
                {viaje.vehiculo_placa && (
                  <div className="mt-1.5 inline-flex items-center gap-1.5 bg-[#FACC15] border border-gray-900 rounded-lg px-2.5 py-0.5">
                    <span className="text-[9px] font-black bg-gray-900 text-white px-1 rounded">
                      PE
                    </span>
                    <span className="font-mono text-xs font-black text-gray-900">
                      {viaje.vehiculo_placa}
                    </span>
                  </div>
                )}
              </div>

              {telefonoConductor && (
                <div className="flex items-center gap-2">
                  <a
                    href={`https://wa.me/51${telefonoConductor}`}
                    target="_blank"
                    rel="noreferrer"
                    className="w-10 h-10 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center"
                    title="Contactar por WhatsApp"
                  >
                    <MessageCircle size={18} />
                  </a>
                  <a
                    href={`tel:+51${telefonoConductor}`}
                    className="w-10 h-10 rounded-2xl bg-gray-100 text-gray-800 flex items-center justify-center"
                    title="Llamar al conductor"
                  >
                    <Phone size={18} />
                  </a>
                </div>
              )}
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-3.5 flex items-center justify-between text-xs">
              <span className="font-extrabold text-gray-800 flex items-center gap-1.5">
                <Users size={15} className="text-brand-green" />
                <span>{reserva.asientos_reservados || 1} asiento(s) reservado(s)</span>
              </span>
              <span className="text-gray-500 font-semibold">
                {viaje.asientos_disponibles} libre(s) en el auto
              </span>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div>
                <span className="text-[11px] text-gray-400 block">
                  Pagado vía Mercado Pago
                </span>
                <span className="text-lg font-extrabold text-gray-900">
                  S/ {Number(reserva.monto_total).toFixed(2)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setViajeConcluidoUI(true)}
                className="bg-[#0F172A] hover:bg-slate-800 text-white font-extrabold text-xs uppercase tracking-wider px-5 py-3.5 rounded-2xl flex items-center gap-1.5"
              >
                <ShieldCheck size={16} className="text-brand-green" />
                <span>Confirmar llegada</span>
              </button>
            </div>
          </>
        ) : (
          <div className="text-center py-3 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center mx-auto">
              <CheckCircle2 size={30} />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-gray-900">
                Viaje finalizado con éxito
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Califica tu experiencia con <b>{nombreConductor}</b>.
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 py-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setEstrellas(n)}
                  className="p-1 transition-transform active:scale-90"
                >
                  <Star
                    size={28}
                    className={
                      n <= estrellas
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-gray-200'
                    }
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={guardarCalificacion}
              className="w-full bg-brand-green hover:bg-brand-dark text-white font-extrabold py-4 rounded-2xl text-xs uppercase tracking-wider"
            >
              Enviar calificación
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
