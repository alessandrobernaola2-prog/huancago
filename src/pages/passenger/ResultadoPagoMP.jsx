import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  XCircle,
  Navigation,
  ArrowLeft,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';

export default function ResultadoPagoMP() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const tipoRuta = location.pathname.includes('/exito')
    ? 'exito'
    : location.pathname.includes('/pendiente')
    ? 'pendiente'
    : 'error';

  const reservaId =
    searchParams.get('reserva_id') || searchParams.get('external_reference') || '';
  const paymentId =
    searchParams.get('payment_id') || searchParams.get('collection_id') || '';

  const [verificando, setVerificando] = useState(tipoRuta === 'exito');
  const [reserva, setReserva] = useState(null);

  useEffect(() => {
    let montado = true;

    const sincronizarResultado = async () => {
      try {
        // Si retorna con payment_id aprobado, solicitar confirmación idempotente al servidor
        if (tipoRuta === 'exito' && paymentId) {
          await supabase.functions.invoke('webhook-mercadopago', {
            body: {
              action: 'verify_return',
              payment_id: paymentId,
              reserva_id: reservaId,
            },
          });
        }

        if (reservaId) {
          const { data } = await supabase
            .from('reservas')
            .select('*, viajes(*)')
            .eq('id', reservaId)
            .maybeSingle();

          if (montado && data) {
            setReserva(data);
          }
        }
      } finally {
        if (montado) setVerificando(false);
      }
    };

    sincronizarResultado();

    return () => {
      montado = false;
    };
  }, [tipoRuta, paymentId, reservaId]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 max-w-md mx-auto flex flex-col justify-between">
      <div className="flex items-center justify-center pt-2">
        <LogoHuancaGo variant="full" size="md" />
      </div>

      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm text-center space-y-5 my-auto">
        {verificando ? (
          <div className="py-8 space-y-3">
            <Loader2 size={36} className="text-brand-green animate-spin mx-auto" />
            <h2 className="text-lg font-extrabold text-gray-900">
              Confirmando pago con Mercado Pago...
            </h2>
            <p className="text-xs text-gray-500">
              Estamos asegurando tu asiento y acreditando el viaje en tiempo real.
            </p>
          </div>
        ) : tipoRuta === 'exito' ? (
          <>
            <div className="w-16 h-16 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center mx-auto">
              <CheckCircle2 size={34} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase bg-emerald-50 text-brand-green px-3 py-1 rounded-full">
                <ShieldCheck size={12} /> Pago Aprobado
              </span>
              <h1 className="text-2xl font-extrabold text-gray-900 mt-2">
                Asiento reservado con éxito
              </h1>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                Tu reserva en Mercado Pago fue procesada y el asiento ya fue descontado del vehículo.
              </p>
            </div>

            {reserva && (
              <div className="bg-[#F8FAFC] rounded-2xl p-4 text-left space-y-2 border border-gray-100 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400 font-semibold">Código de abordaje</span>
                  <span className="font-mono text-base font-black text-[#0F172A]">
                    {reserva.codigo_abordaje || 'VERIFICADO'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400 font-semibold">Monto pagado</span>
                  <span className="font-extrabold text-brand-green">
                    S/ {Number(reserva.monto_total || 0).toFixed(2)}
                  </span>
                </div>
                {reserva.viajes?.destino_nombre && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400 font-semibold">Destino</span>
                    <span className="font-bold text-gray-800 truncate max-w-[180px]">
                      {reserva.viajes.destino_nombre}
                    </span>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                navigate(
                  reservaId
                    ? `/pasajero/viaje-activo?reserva_id=${reservaId}`
                    : '/pasajero/rutas',
                  { replace: true }
                )
              }
              className="w-full bg-brand-green hover:bg-brand-dark text-white font-extrabold py-4 rounded-2xl text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <Navigation size={16} />
              <span>Seguir vehículo en el mapa</span>
            </button>
          </>
        ) : tipoRuta === 'pendiente' ? (
          <>
            <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center mx-auto">
              <Clock size={34} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-gray-900">
                Pago en verificación
              </h1>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                Mercado Pago está confirmando tu operación. Apenas se apruebe el webhook, tu asiento quedará activo en Mis Reservas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/pasajero/rutas', { replace: true })}
              className="w-full bg-[#0F172A] text-white font-extrabold py-4 rounded-2xl text-xs uppercase tracking-wider"
            >
              Ir a Mis Reservas
            </button>
          </>
        ) : (
          <>
            <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto">
              <XCircle size={34} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-gray-900">
                No se completó el pago
              </h1>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                La operación fue cancelada o rechazada por el medio de pago. No se realizó ningún cargo a tu cuenta.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/pasajero/inicio', { replace: true })}
              className="w-full bg-[#0F172A] text-white font-extrabold py-4 rounded-2xl text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <ArrowLeft size={16} />
              <span>Volver al mapa e intentar de nuevo</span>
            </button>
          </>
        )}
      </div>

      <p className="text-center text-[11px] text-gray-400">
        Pagos procesados de forma segura con Mercado Pago Checkout Pro
      </p>
    </div>
  );
}
