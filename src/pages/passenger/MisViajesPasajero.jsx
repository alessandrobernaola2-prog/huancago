import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Navigation,
  Wallet,
  CreditCard,
  ShieldCheck,
  Clock,
  RefreshCw,
} from 'lucide-react';
import BottomNav from '../../components/layout/BottomNav';
import SidebarDrawer from '../../components/layout/SidebarDrawer';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';
import { supabase } from '../../services/supabaseClient';
import { useAuth } from '../../context/authStore';

export default function MisViajesPasajero() {
  const navigate = useNavigate();
  const location = useLocation();
  const { authUser, porcentajeComision, porcentajeConductor } = useAuth();
  const esVistaBilletera = location.pathname.includes('billetera');

  const [drawerAbierto, setDrawerAbierto] = useState(false);
  const [reservas, setReservas] = useState([]);
  const [cargando, setCargando] = useState(true);

  const consultarReservasPasajero = useCallback(async () => {
    if (!authUser?.id) return [];
    const { data } = await supabase
      .from('reservas')
      .select('*, viajes(*)')
      .eq('pasajero_id', authUser.id)
      .order('created_at', { ascending: false })
      .limit(30);
    return data || [];
  }, [authUser]);

  const cargarHistorialReal = useCallback(async () => {
    setCargando(true);
    try {
      const lista = await consultarReservasPasajero();
      setReservas(lista);
    } finally {
      setCargando(false);
    }
  }, [consultarReservasPasajero]);

  useEffect(() => {
    let montado = true;
    consultarReservasPasajero()
      .then((lista) => {
        if (montado) setReservas(lista);
      })
      .finally(() => {
        if (montado) setCargando(false);
      });
    return () => {
      montado = false;
    };
  }, [consultarReservasPasajero]);

  const aprobadas = reservas.filter((r) => r.estado_pago === 'aprobado');
  const totalPagado = aprobadas.reduce((acc, r) => acc + Number(r.monto_total || 0), 0);
  const reservaActiva = aprobadas.find(
    (r) => r.viajes && (r.viajes.estado === 'activo' || r.viajes.estado === 'en_curso')
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-28 max-w-md mx-auto p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <LogoHuancaGo variant="full" size="xs" />
          <h1 className="text-2xl font-extrabold text-gray-900 mt-2">
            {esVistaBilletera ? 'Pagos y Resumen' : 'Mis Reservas'}
          </h1>
        </div>
        <button
          type="button"
          onClick={cargarHistorialReal}
          className="w-10 h-10 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-600"
          title="Actualizar reservas"
        >
          <RefreshCw size={16} className={cargando ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Resumen Financiero Real */}
      <div className="bg-[#0F172A] text-white rounded-3xl p-5 space-y-4 shadow-md">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-green flex items-center gap-1.5">
            <ShieldCheck size={14} />
            <span>PAGOS PROTEGIDOS MERCADO PAGO</span>
          </span>
          <Wallet size={18} className="text-gray-400" />
        </div>

        <div className="grid grid-cols-2 gap-4 pt-1">
          <div>
            <span className="text-3xl font-extrabold text-brand-green">
              S/ {totalPagado.toFixed(2)}
            </span>
            <span className="block text-[11px] text-gray-400 mt-0.5">
              Total en viajes aprobados
            </span>
          </div>
          <div className="border-l border-gray-800 pl-4">
            <span className="text-2xl font-extrabold text-white">
              {aprobadas.length}
            </span>
            <span className="block text-[11px] text-gray-400 mt-0.5">
              Reservas confirmadas
            </span>
          </div>
        </div>
      </div>

      {esVistaBilletera && (
        <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-400">
            Pasarela Oficial Integrada
          </h3>
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F8FAFC]">
            <div className="flex items-center gap-3">
              <CreditCard size={19} className="text-blue-600 shrink-0" />
              <div>
                <p className="text-sm font-extrabold text-gray-900">
                  Mercado Pago Checkout Pro
                </p>
                <p className="text-xs text-gray-500">
                  Tarjetas y Yape • {porcentajeConductor}% conductor / {porcentajeComision}% plataforma
                </p>
              </div>
            </div>
            <span className="text-[10px] font-extrabold bg-brand-light text-brand-green px-2.5 py-1 rounded-full">
              ACTIVO
            </span>
          </div>
        </div>
      )}

      {/* Reserva en Curso */}
      {reservaActiva && (
        <div
          onClick={() =>
            navigate(`/pasajero/viaje-activo?reserva_id=${reservaActiva.id}`)
          }
          className="bg-emerald-50 border-2 border-brand-green rounded-3xl p-4 flex items-center justify-between cursor-pointer"
        >
          <div className="space-y-0.5 pr-2">
            <span className="text-[10px] font-extrabold uppercase text-brand-green">
              Viaje Activo • PIN {reservaActiva.codigo_abordaje || 'OK'}
            </span>
            <h3 className="text-sm font-extrabold text-gray-900">
              Hacia {reservaActiva.viajes?.destino_nombre}
            </h3>
            <p className="text-xs text-gray-600">
              Toca para ver el vehículo en el mapa
            </p>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-brand-green text-white flex items-center justify-center shrink-0">
            <Navigation size={18} />
          </div>
        </div>
      )}

      {/* Lista de Reservas Reales */}
      <div className="space-y-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-400">
          Historial de Operaciones
        </h3>

        {reservas.length === 0 && !cargando ? (
          <div className="bg-white rounded-3xl p-8 border border-gray-100 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
              <Clock size={26} />
            </div>
            <p className="text-sm font-bold text-gray-700">
              Aún no registras reservas en tu cuenta
            </p>
            <button
              type="button"
              onClick={() => navigate('/pasajero/inicio')}
              className="bg-brand-green text-white font-extrabold text-xs px-5 py-3 rounded-2xl"
            >
              Buscar rutas disponibles
            </button>
          </div>
        ) : (
          reservas.map((r) => (
            <div
              key={r.id}
              onClick={() =>
                r.estado_pago === 'aprobado' &&
                navigate(`/pasajero/viaje-activo?reserva_id=${r.id}`)
              }
              className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm flex items-start justify-between cursor-pointer hover:border-gray-200"
            >
              <div className="min-w-0 pr-2">
                <span
                  className={`inline-block text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                    r.estado_pago === 'aprobado'
                      ? 'bg-brand-light text-brand-green'
                      : r.estado_pago === 'pendiente'
                      ? 'bg-amber-50 text-amber-600'
                      : 'bg-red-50 text-red-600'
                  }`}
                >
                  {r.estado_pago}
                </span>
                <h4 className="text-sm font-extrabold text-gray-900 truncate mt-1">
                  {r.punto_recogida || r.viajes?.origen_nombre || 'Origen'} →{' '}
                  {r.punto_bajada || r.viajes?.destino_nombre || 'Destino'}
                </h4>
                <p className="text-xs text-gray-400 mt-0.5">
                  {r.asientos_reservados || 1} asiento(s) • {r.distancia_km || 0} km
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-base font-extrabold text-gray-900 block">
                  S/ {Number(r.monto_total || 0).toFixed(2)}
                </span>
                {r.codigo_abordaje && r.estado_pago === 'aprobado' && (
                  <span className="text-[10px] font-mono font-bold text-gray-500">
                    PIN: {r.codigo_abordaje}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <SidebarDrawer
        abierto={drawerAbierto}
        onClose={() => setDrawerAbierto(false)}
        rolActual="pasajero"
      />
      <BottomNav rol="pasajero" onOpenDrawer={() => setDrawerAbierto(true)} />
    </div>
  );
}
