import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ChevronRight,
  Wallet,
  ArrowUpRight,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Check,
  X,
} from 'lucide-react';
import BottomNav from '../../components/layout/BottomNav';
import SidebarDrawer from '../../components/layout/SidebarDrawer';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';
import { supabase, conTimeout } from '../../services/supabaseClient';
import { useAuth } from '../../context/authStore';

export default function Billetera() {
  const {
    authUser,
    usuario,
    porcentajeComision,
    porcentajeConductor,
    retiroMinimo,
    recargarPerfil,
  } = useAuth();

  const [drawerAbierto, setDrawerAbierto] = useState(false);
  const [filtroTiempo, setFiltroTiempo] = useState('Total');

  const [saldo, setSaldo] = useState(Number(usuario?.saldo_billetera || 0));
  const [metodoCobro, setMetodoCobro] = useState(
    usuario?.metodo_cobro_preferido || 'Yape'
  );
  const [telefonoCobro, setTelefonoCobro] = useState(
    usuario?.numero_yape_plin || usuario?.telefono || ''
  );
  const [editandoCobro, setEditandoCobro] = useState(false);

  const [movimientos, setMovimientos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [procesandoRetiro, setProcesandoRetiro] = useState(false);
  const [avisoExito, setAvisoExito] = useState('');
  const [avisoError, setAvisoError] = useState('');
  const [fechaRef] = useState(() => new Date());

  const consultarDatosBilletera = useCallback(async () => {
    if (!authUser?.id) return null;
    try {
      const [perfilRes, reservasRes] = await Promise.all([
        conTimeout(
          supabase
            .from('perfiles')
            .select('saldo_billetera, numero_yape_plin, telefono, metodo_cobro_preferido')
            .eq('id', authUser.id)
            .maybeSingle(),
          3000
        ),
        conTimeout(
          supabase
            .from('reservas')
            .select('*')
            .eq('conductor_id', authUser.id)
            .eq('estado_pago', 'aprobado')
            .order('created_at', { ascending: false })
            .limit(40),
          3000
        ),
      ]);
      return {
        perfil: perfilRes?.data || null,
        reservas: reservasRes?.data || [],
      };
    } catch {
      return null;
    }
  }, [authUser]);

  const aplicarResultadoBilletera = useCallback((res) => {
    if (!res) return;
    if (res.perfil) {
      setSaldo(Number(res.perfil.saldo_billetera || 0));
      if (res.perfil.numero_yape_plin || res.perfil.telefono) {
        setTelefonoCobro(res.perfil.numero_yape_plin || res.perfil.telefono);
      }
      if (res.perfil.metodo_cobro_preferido) {
        setMetodoCobro(res.perfil.metodo_cobro_preferido);
      }
    }
    setMovimientos(res.reservas);
  }, []);

  const cargarBilleteraReal = useCallback(async () => {
    setCargando(true);
    try {
      const res = await consultarDatosBilletera();
      aplicarResultadoBilletera(res);
    } finally {
      setCargando(false);
    }
  }, [consultarDatosBilletera, aplicarResultadoBilletera]);

  useEffect(() => {
    let montado = true;
    consultarDatosBilletera().then((res) => {
      if (montado) aplicarResultadoBilletera(res);
    });

    if (!authUser?.id) {
      return () => {
        montado = false;
      };
    }
    const canal = supabase
      .channel(`billetera-real-${authUser.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'perfiles',
          filter: `id=eq.${authUser.id}`,
        },
        () => {
          consultarDatosBilletera().then((res) => {
            if (montado) aplicarResultadoBilletera(res);
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'reservas',
          filter: `conductor_id=eq.${authUser.id}`,
        },
        () => {
          consultarDatosBilletera().then((res) => {
            if (montado) aplicarResultadoBilletera(res);
          });
        }
      )
      .subscribe();

    return () => {
      montado = false;
      supabase.removeChannel(canal);
    };
  }, [authUser, consultarDatosBilletera, aplicarResultadoBilletera]);

  const movimientosFiltrados = useMemo(() => {
    return movimientos.filter((m) => {
      if (filtroTiempo === 'Total' || !m.created_at) return true;
      const fecha = new Date(m.created_at);
      if (filtroTiempo === 'Hoy') {
        return fecha.toDateString() === fechaRef.toDateString();
      }
      if (filtroTiempo === 'Mes') {
        return (
          fecha.getMonth() === fechaRef.getMonth() &&
          fecha.getFullYear() === fechaRef.getFullYear()
        );
      }
      if (filtroTiempo === 'Año') {
        return fecha.getFullYear() === fechaRef.getFullYear();
      }
      return true;
    });
  }, [movimientos, filtroTiempo, fechaRef]);

  const comisionPeriodo = useMemo(
    () =>
      movimientosFiltrados.reduce(
        (acc, m) => acc + Number(m.comision_app || 0),
        0
      ),
    [movimientosFiltrados]
  );

  const guardarMetodoCobro = async () => {
    if (!/^\d{9}$/.test(telefonoCobro.trim()) || !authUser?.id) {
      setAvisoError('Ingresa un número celular válido de 9 dígitos afiliado a Yape o Plin.');
      return;
    }

    setAvisoError('');
    await supabase
      .from('perfiles')
      .update({
        numero_yape_plin: telefonoCobro.trim(),
        metodo_cobro_preferido: metodoCobro,
      })
      .eq('id', authUser.id);

    await recargarPerfil();
    setEditandoCobro(false);
    setAvisoExito(`Cuenta de cobro ${metodoCobro} (${telefonoCobro}) actualizada.`);
  };

  const solicitarRetiro = async () => {
    setAvisoError('');
    setAvisoExito('');

    if (saldo < retiroMinimo) {
      setAvisoError(
        `El saldo mínimo para solicitar un retiro a Yape o Plin es S/ ${retiroMinimo.toFixed(2)}.`
      );
      return;
    }

    if (!/^\d{9}$/.test(telefonoCobro.trim())) {
      setAvisoError('Configura un número celular válido de 9 dígitos antes de retirar.');
      setEditandoCobro(true);
      return;
    }

    setProcesandoRetiro(true);
    const montoSolicitado = Number(saldo.toFixed(2));

    try {
      const { error: rpcError } = await supabase.rpc('solicitar_retiro_conductor', {
        p_monto: montoSolicitado,
        p_metodo: metodoCobro,
        p_telefono: telefonoCobro.trim(),
      });

      if (rpcError) {
        // Respaldo si el RPC aún no fue creado
        const { error: errIns } = await supabase.from('retiros').insert([
          {
            conductor_id: authUser.id,
            monto: montoSolicitado,
            metodo_cobro: metodoCobro,
            telefono_destino: telefonoCobro.trim(),
            estado: 'pendiente',
          },
        ]);
        if (errIns) throw errIns;

        const { error: errUpd } = await supabase
          .from('perfiles')
          .update({ saldo_billetera: 0.0 })
          .eq('id', authUser.id);
        if (errUpd) throw errUpd;
      }

      setSaldo(0.0);
      await recargarPerfil();
      setAvisoExito(
        `Solicitud de retiro por S/ ${montoSolicitado.toFixed(
          2
        )} enviada a tesorería (${metodoCobro}: ${telefonoCobro}).`
      );
    } catch (err) {
      setAvisoError(err.message);
    } finally {
      setProcesandoRetiro(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-28 max-w-md mx-auto p-6">
      <div className="flex items-center justify-between mb-5">
        <LogoHuancaGo variant="full" size="xs" />
        <button
          type="button"
          onClick={cargarBilleteraReal}
          className="w-9 h-9 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-600"
          title="Sincronizar billetera"
        >
          <RefreshCw size={15} className={cargando ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Tarjeta Principal de Saldo con Comisión Dinámica */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 block">
              SALDO DISPONIBLE ({porcentajeConductor}%)
            </span>
            <div className="text-4xl font-extrabold text-gray-900 mt-1">
              <span className="text-brand-green text-2xl mr-1">S/</span>
              {saldo.toFixed(2)}
            </div>
          </div>

          <button
            type="button"
            disabled={procesandoRetiro}
            onClick={solicitarRetiro}
            className="bg-brand-green hover:bg-brand-dark disabled:opacity-60 text-white font-extrabold text-xs px-5 py-3.5 rounded-2xl shadow-sm uppercase tracking-wider"
          >
            {procesandoRetiro ? 'Enviando...' : 'Retirar'}
          </button>
        </div>

        <div className="border-t border-gray-100 pt-4">
          <div className="grid grid-cols-4 bg-[#F8FAFC] p-1 rounded-2xl border border-gray-100 mb-4">
            {['Hoy', 'Mes', 'Año', 'Total'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFiltroTiempo(tab)}
                className={`py-2 rounded-xl text-xs font-bold transition-all ${
                  filtroTiempo === tab
                    ? 'bg-white text-brand-green shadow-sm font-extrabold'
                    : 'text-gray-400'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 text-center divide-x divide-gray-100 pt-1">
            <div>
              <span className="text-base font-extrabold text-gray-900 block">
                {movimientosFiltrados.length}
              </span>
              <span className="text-[11px] text-gray-400">Reservas</span>
            </div>
            <div>
              <span className="text-base font-extrabold text-gray-900 block">
                {movimientosFiltrados.reduce(
                  (acc, m) => acc + Number(m.asientos_reservados || 1),
                  0
                )}
              </span>
              <span className="text-[11px] text-gray-400">Asientos</span>
            </div>
            <div>
              <span className="text-base font-extrabold text-gray-900 block">
                S/ {comisionPeriodo.toFixed(2)}
              </span>
              <span className="text-[11px] text-gray-400">
                Comisión ({porcentajeComision}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {avisoExito && (
        <div className="mt-4 p-3.5 rounded-2xl bg-brand-light border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-start gap-2">
          <CheckCircle2 size={16} className="text-brand-green shrink-0 mt-0.5" />
          <span>{avisoExito}</span>
        </div>
      )}

      {avisoError && (
        <div className="mt-4 p-3.5 rounded-2xl bg-red-50 border border-red-100 text-xs font-semibold text-red-600 flex items-start gap-2">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{avisoError}</span>
        </div>
      )}

      {/* Configuración de Cuenta Yape / Plin */}
      <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm mt-4">
        {!editandoCobro ? (
          <div
            onClick={() => setEditandoCobro(true)}
            className="flex items-center justify-between cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                <Smartphone size={19} />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-gray-900">
                  Destino de liquidación
                </h3>
                <p className="text-xs text-brand-green font-semibold mt-0.5">
                  {metodoCobro}: {telefonoCobro || 'Sin configurar'} • Mín. S/{' '}
                  {retiroMinimo.toFixed(2)}
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase text-gray-500">
                Configurar Yape o Plin
              </span>
              <button
                type="button"
                onClick={() => setEditandoCobro(false)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {['Yape', 'Plin'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMetodoCobro(m)}
                  className={`py-2 rounded-xl text-xs font-extrabold border ${
                    metodoCobro === m
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-[#F8FAFC] text-gray-600 border-gray-200'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={9}
                value={telefonoCobro}
                onChange={(e) => setTelefonoCobro(e.target.value.replace(/\D/g, ''))}
                placeholder="Celular de 9 dígitos"
                className="flex-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:border-brand-green"
              />
              <button
                type="button"
                onClick={guardarMetodoCobro}
                className="px-4 py-2.5 rounded-xl bg-brand-green text-white text-xs font-extrabold flex items-center gap-1"
              >
                <Check size={14} />
                <span>Guardar</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Historial de Ganancias Acreditadas por Mercado Pago */}
      <div className="flex items-center justify-between mt-6 mb-3">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400">
          ABONOS APROBADOS ({filtroTiempo.toUpperCase()})
        </span>
      </div>

      {movimientosFiltrados.length === 0 ? (
        <div className="text-center py-8 bg-white rounded-3xl border border-gray-100">
          <div className="w-14 h-14 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center mx-auto mb-3">
            <Wallet size={26} />
          </div>
          <h4 className="font-extrabold text-gray-900 text-sm">
            Sin abonos en este periodo
          </h4>
          <p className="text-xs text-gray-400 mt-1 px-6">
            Cada pago aprobado en Mercado Pago acredita automáticamente el {porcentajeConductor}% en tu saldo.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {movimientosFiltrados.map((mov) => (
            <div
              key={mov.id}
              className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between"
            >
              <div className="flex items-center gap-3 min-w-0 pr-2">
                <div className="w-10 h-10 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center shrink-0">
                  <ArrowUpRight size={20} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-extrabold text-gray-900 truncate">
                    {mov.punto_bajada || 'Reserva Compartida'} ({mov.distancia_km || 0} km)
                  </h4>
                  <p className="text-xs text-gray-400 truncate">
                    Pagado: S/ {Number(mov.monto_total).toFixed(2)} • Comisión{' '}
                    {mov.porcentaje_comision ?? porcentajeComision}%: S/{' '}
                    {Number(mov.comision_app).toFixed(2)}
                  </p>
                </div>
              </div>
              <span className="text-sm font-extrabold text-brand-green shrink-0">
                + S/ {Number(mov.ganancia_conductor).toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      )}

      <SidebarDrawer
        abierto={drawerAbierto}
        onClose={() => setDrawerAbierto(false)}
        rolActual="conductor"
      />
      <BottomNav rol="conductor" onOpenDrawer={() => setDrawerAbierto(true)} />
    </div>
  );
}
