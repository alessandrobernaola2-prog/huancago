import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Car,
  Users,
  Palette,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/authStore';
import { supabase } from '../../services/supabaseClient';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';

export default function MiVehiculo() {
  const navigate = useNavigate();
  const { authUser, usuario, recargarPerfil } = useAuth();

  const autoInicial = usuario?.vehiculoObj || {
    marca_modelo: '',
    anio: 2023,
    placa: usuario?.placa || '',
    color: 'Blanco',
    carroceria: 'Sedán',
    capacidad_total: 4,
  };

  const [form, setForm] = useState(autoInicial);
  const [guardando, setGuardando] = useState(false);
  const [mensajeError, setMensajeError] = useState('');

  const guardarVehiculo = async (e) => {
    e.preventDefault();
    if (!authUser?.id) return;
    setGuardando(true);
    setMensajeError('');

    const payloadAuto = {
      conductor_id: authUser.id,
      marca_modelo: form.marca_modelo.trim(),
      anio: Number(form.anio),
      placa: form.placa.trim().toUpperCase(),
      color: form.color.trim(),
      carroceria: form.carroceria || 'Sedán',
      capacidad_total: Math.min(6, Math.max(1, Number(form.capacidad_total))),
    };

    try {
      const { data: existente } = await supabase
        .from('vehiculos')
        .select('id')
        .eq('conductor_id', authUser.id)
        .maybeSingle();

      if (existente?.id) {
        const { error } = await supabase
          .from('vehiculos')
          .update(payloadAuto)
          .eq('id', existente.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('vehiculos').insert([payloadAuto]);
        if (error) throw error;
      }

      await recargarPerfil();
      navigate('/conductor/perfil');
    } catch (err) {
      setMensajeError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 max-w-md mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="w-10 h-10 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-800"
        >
          <ArrowLeft size={19} />
        </button>
        <LogoHuancaGo variant="full" size="sm" />
        <div className="w-10" />
      </div>

      {/* Vista previa con icono vectorial y placa peruana */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#0F172A] text-brand-green mx-auto flex items-center justify-center mb-3">
          <Car size={32} />
        </div>
        <h2 className="text-xl font-extrabold text-gray-900">
          {form.marca_modelo || 'Registra tu Vehículo'}
        </h2>
        <p className="text-xs text-gray-500 mt-0.5">
          {form.carroceria} • Año {form.anio} • {form.color}
        </p>

        <div className="mt-4 inline-flex items-center gap-2 bg-[#FACC15] border-2 border-gray-900 rounded-2xl px-5 py-2 shadow-sm">
          <span className="bg-gray-900 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded">
            PE
          </span>
          <span className="font-mono text-xl font-black tracking-widest text-gray-900 uppercase">
            {form.placa || 'SIN-PLACA'}
          </span>
        </div>
      </div>

      <form
        onSubmit={guardarVehiculo}
        className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-4"
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase flex items-center gap-1">
              <Car size={12} />
              <span>Marca y Modelo</span>
            </label>
            <input
              type="text"
              required
              value={form.marca_modelo}
              onChange={(e) => setForm({ ...form, marca_modelo: e.target.value })}
              placeholder="Toyota Yaris"
              className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:border-brand-green"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase">
              Placa de Rodaje
            </label>
            <input
              type="text"
              required
              maxLength={8}
              value={form.placa}
              onChange={(e) => setForm({ ...form, placa: e.target.value.toUpperCase() })}
              placeholder="W3K-418"
              className="w-full mt-1 bg-[#FACC15]/25 border border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-black uppercase focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase">Año</label>
            <input
              type="number"
              min={2005}
              max={2027}
              required
              value={form.anio}
              onChange={(e) => setForm({ ...form, anio: e.target.value })}
              className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-bold focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase flex items-center gap-1">
              <Palette size={12} />
              <span>Color</span>
            </label>
            <input
              type="text"
              required
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
              className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-bold focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase flex items-center gap-1">
              <Users size={12} />
              <span>Asientos</span>
            </label>
            <input
              type="number"
              min={1}
              max={6}
              required
              value={form.capacidad_total}
              onChange={(e) => setForm({ ...form, capacidad_total: e.target.value })}
              className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-bold focus:outline-none"
            />
          </div>
        </div>

        {mensajeError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-xs text-red-600 font-semibold flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{mensajeError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={guardando}
          className="w-full bg-brand-green hover:bg-brand-dark disabled:opacity-60 text-white font-extrabold py-4 rounded-2xl shadow-sm flex items-center justify-center gap-2 text-xs uppercase tracking-wider"
        >
          {guardando ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle2 size={17} />}
          <span>{guardando ? 'Guardando vehículo...' : 'Guardar Vehículo'}</span>
        </button>
      </form>
    </div>
  );
}
