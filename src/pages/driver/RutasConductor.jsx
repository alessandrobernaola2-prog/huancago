import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  CalendarCheck,
  Users,
  CheckCircle2,
  XCircle,
  MapPin,
  Lock,
  RefreshCw,
  Navigation,
} from 'lucide-react';
import BottomNav from '../../components/layout/BottomNav';
import SidebarDrawer from '../../components/layout/SidebarDrawer';
import { supabase } from '../../services/supabaseClient';
import { useAuth } from '../../context/authStore';

export default function RutasConductor() {
  const navigate = useNavigate();
  const { authUser, conductorVerificado } = useAuth();

  const [drawerAbierto, setDrawerAbierto] = useState(false);
  const [tab, setTab] = useState('En Curso');
  const [viajes, setViajes] = useState([]);
  const [cargando, setCargando] = useState(true);

  const obtenerMisRutas = useCallback(async () => {
    if (!authUser?.id) return [];
    const { data } = await supabase
      .from('viajes')
      .select('*')
      .eq('conductor_id', authUser.id)
      .order('created_at', { ascending: false })
      .limit(30);
    return data || [];
  }, [authUser]);

  const cargarMisRutas = useCallback(async () => {
    setCargando(true);
    try {
      const lista = await obtenerMisRutas();
      setViajes(lista);
    } finally {
      setCargando(false);
    }
  }, [obtenerMisRutas]);

  useEffect(() => {
    let montado = true;
    obtenerMisRutas()
      .then((lista) => {
        if (montado) setViajes(lista);
      })
      .finally(() => {
        if (montado) setCargando(false);
      });

    if (!authUser?.id) {
      return () => {
        montado = false;
      };
    }
    const canal = supabase
      .channel(`rutas-conductor-${authUser.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'viajes',
          filter: `conductor_id=eq.${authUser.id}`,
        },
        () => {
          obtenerMisRutas().then((lista) => {
            if (montado) setViajes(lista);
          });
        }
      )
      .subscribe();

    return () => {
      montado = false;
      supabase.removeChannel(canal);
    };
  }, [authUser, obtenerMisRutas]);

  const cambiarEstadoViaje = async (viajeId, nuevoEstado) => {
    await supabase
      .from('viajes')
      .update({ estado: nuevoEstado })
      .eq('id', viajeId)
      .eq('conductor_id', authUser.id);
    cargarMisRutas();
  };

  const irANuevaRuta = () => {
    if (!conductorVerificado) {
      navigate('/conductor/verificacion?bloqueo=1');
      return;
    }
    navigate('/conductor/nueva-ruta');
  };

  const viajesFiltrados = viajes.filter((v) => {
    if (tab === 'En Curso') return v.estado === 'activo' || v.estado === 'en_curso';
    if (tab === 'Programados') return v.estado === 'programado';
    return v.estado === 'completado' || v.estado === 'cancelado';
  });

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-28 max-w-md mx-auto flex flex-col justify-between">
      <div>
        <div className="bg-white pt-6 px-6 border-b border-gray-100 sticky top-0 z-10">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-lg font-extrabold text-gray-900">Mis Salidas</h1>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={cargarMisRutas}
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600"
              >
                <RefreshCw size={14} className={cargando ? 'animate-spin' : ''} />
              </button>
              <button
                type="button"
                onClick={irANuevaRuta}
                className="text-xs font-extrabold text-white bg-brand-green px-3.5 py-1.5 rounded-full flex items-center gap-1"
              >
                {conductorVerificado ? <Plus size={14} /> : <Lock size={13} />}
                <span>Nueva</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 text-center">
            {['En Curso', 'Programados', 'Historial'].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={`pb-3.5 text-sm transition-all relative ${
                  tab === item
                    ? 'font-extrabold text-gray-900'
                    : 'font-semibold text-gray-400'
                }`}
              >
                {item}
                {tab === item && (
                  <span className="absolute bottom-0 left-6 right-6 h-1 bg-brand-green rounded-full" />
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 space-y-3.5">
          {viajesFiltrados.length === 0 && !cargando ? (
            <div className="py-12 text-center">
              <div className="w-24 h-24 rounded-full bg-brand-light/80 mx-auto flex items-center justify-center text-brand-green mb-5">
                <CalendarCheck size={40} strokeWidth={1.8} />
              </div>
              <p className="text-sm font-bold text-gray-600 max-w-xs mx-auto leading-relaxed">
                No registras rutas en la sección &ldquo;{tab}&rdquo;.
              </p>
              <button
                type="button"
                onClick={irANuevaRuta}
                className="mt-5 inline-flex items-center gap-2 bg-brand-green hover:bg-brand-dark text-white font-extrabold text-xs uppercase tracking-wider px-6 py-4 rounded-2xl shadow-md"
              >
                {conductorVerificado ? <Plus size={16} /> : <Lock size={15} />}
                <span>
                  {conductorVerificado
                    ? 'Publicar nueva ruta'
                    : 'Verificar expediente para publicar'}
                </span>
              </button>
            </div>
          ) : (
            viajesFiltrados.map((v) => {
              const totales = Number(v.asientos_totales || 4);
              const libres = Number(v.asientos_disponibles || 0);
              const ocupados = Math.max(0, totales - libres);

              return (
                <div
                  key={v.id}
                  className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3.5"
                >
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 pr-2">
                      <span
                        className={`inline-block text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                          v.estado === 'activo'
                            ? 'bg-brand-light text-brand-green'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {v.estado === 'activo' ? 'Ruta activa en mapa' : v.estado}
                      </span>
                      <h3 className="text-base font-extrabold text-gray-900 mt-1.5 truncate">
                        Hacia {v.destino_nombre}
                      </h3>
                      <p className="text-xs text-gray-500 flex items-center gap-1 truncate mt-0.5">
                        <MapPin size={12} className="shrink-0" />
                        <span>Desde {v.origen_nombre}</span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-lg font-extrabold text-brand-green block">
                        S/ {Number(v.precio_sugerido || 0).toFixed(2)}
                      </span>
                      <span className="text-[10px] text-gray-400">por asiento</span>
                    </div>
                  </div>

                  <div className="bg-[#F8FAFC] rounded-2xl p-3 flex items-center justify-between text-xs">
                    <span className="font-bold text-gray-700 flex items-center gap-1.5">
                      <Users size={15} className="text-brand-green" />
                      <span>
                        {ocupados} reservado(s) • {libres} disponible(s)
                      </span>
                    </span>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: totales }).map((_, idx) => (
                        <span
                          key={idx}
                          className={`w-3.5 h-3.5 rounded-md ${
                            idx < ocupados ? 'bg-brand-green' : 'bg-gray-200'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {(v.estado === 'activo' || v.estado === 'en_curso') && (
                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        onClick={() => navigate(`/conductor/en-ruta/${v.id}`)}
                        className="w-full py-3 rounded-xl bg-brand-green hover:bg-brand-dark text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <Navigation size={14} />
                        <span>Abrir Mapa y Transmitir GPS en Vivo</span>
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => cambiarEstadoViaje(v.id, 'completado')}
                          className="py-2.5 rounded-xl bg-[#0F172A] text-white font-extrabold text-xs flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 size={14} className="text-brand-green" />
                          <span>Finalizar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => cambiarEstadoViaje(v.id, 'cancelado')}
                          className="py-2.5 rounded-xl bg-red-50 text-red-600 font-bold text-xs flex items-center justify-center gap-1.5"
                        >
                          <XCircle size={14} />
                          <span>Cancelar</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <SidebarDrawer
        abierto={drawerAbierto}
        onClose={() => setDrawerAbierto(false)}
        rolActual="conductor"
      />
      <BottomNav rol="conductor" onOpenDrawer={() => setDrawerAbierto(true)} />
    </div>
  );
}
