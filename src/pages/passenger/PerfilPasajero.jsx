import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Star,
  ShieldCheck,
  GraduationCap,
  Phone,
  Mail,
  Car,
  ChevronRight,
  IdCard,
  Check,
  Lock,
} from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import { useAuth } from '../../context/authStore';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';

export default function PerfilPasajero() {
  const navigate = useNavigate();
  const { authUser, usuario, cambiarRol, recargarPerfil } = useAuth();

  const [editandoTel, setEditandoTel] = useState(false);
  const [nuevoTel, setNuevoTel] = useState(usuario?.telefono || '');
  const [guardando, setGuardando] = useState(false);

  const nombre = usuario?.nombres
    ? `${usuario.nombres} ${usuario.apellidos || ''}`.trim()
    : 'Estudiante';

  const guardarTelefono = async () => {
    if (!/^\d{9}$/.test(nuevoTel.trim()) || !authUser?.id) return;
    setGuardando(true);
    await supabase
      .from('perfiles')
      .update({
        telefono: nuevoTel.trim(),
        numero_yape_plin: nuevoTel.trim(),
      })
      .eq('id', authUser.id);
    await recargarPerfil();
    setGuardando(false);
    setEditandoTel(false);
  };

  const pasarAConductor = async () => {
    await cambiarRol('conductor');
    navigate('/conductor/inicio');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 max-w-md mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/pasajero/inicio')}
          className="w-10 h-10 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-800"
        >
          <ArrowLeft size={19} />
        </button>
        <LogoHuancaGo variant="full" size="sm" />
        <div className="w-10" />
      </div>

      {/* Tarjeta principal del estudiante */}
      <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-[#0F172A] text-white font-extrabold text-2xl flex items-center justify-center shrink-0">
          {nombre.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase bg-emerald-50 text-brand-green px-2.5 py-0.5 rounded-full">
            <ShieldCheck size={12} />
            <span>Estudiante Verificado</span>
          </span>
          <h2 className="text-xl font-extrabold text-gray-900 truncate mt-1">{nombre}</h2>
          <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
            <span className="flex items-center gap-1 font-bold text-gray-800">
              <Star size={13} className="text-amber-400 fill-amber-400" />
              <span>{Number(usuario?.calificacion || 5.0).toFixed(1)}</span>
            </span>
            <span>•</span>
            <span>{usuario?.total_viajes || 0} viajes</span>
          </div>
        </div>
      </div>

      {/* Datos institucionales */}
      <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-4">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-400">
          Credencial Universitaria
        </h3>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center shrink-0">
            <GraduationCap size={20} />
          </div>
          <div>
            <p className="text-xs text-gray-400">Universidad y Código</p>
            <p className="text-sm font-extrabold text-gray-900">
              {usuario?.universidad} • {usuario?.codigo_estudiante}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gray-100 text-gray-700 flex items-center justify-center shrink-0">
            <IdCard size={19} />
          </div>
          <div>
            <p className="text-xs text-gray-400">Documento DNI</p>
            <p className="text-sm font-bold text-gray-900">{usuario?.dni}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Mail size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-gray-400">Correo institucional</p>
            <p className="text-sm font-bold text-gray-900 truncate">{usuario?.correo}</p>
          </div>
        </div>

        <div className="pt-1">
          {!editandoTel ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                  <Phone size={18} />
                </div>
                <div>
                  <p className="text-xs text-gray-400">Celular de contacto</p>
                  <p className="text-sm font-bold text-gray-900">{usuario?.telefono}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNuevoTel(usuario?.telefono || '');
                  setEditandoTel(true);
                }}
                className="text-xs font-extrabold text-brand-green"
              >
                Editar
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={9}
                value={nuevoTel}
                onChange={(e) => setNuevoTel(e.target.value.replace(/\D/g, ''))}
                placeholder="9 dígitos"
                className="flex-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2 text-sm font-bold focus:outline-none focus:border-brand-green"
              />
              <button
                type="button"
                disabled={guardando || nuevoTel.length !== 9}
                onClick={guardarTelefono}
                className="px-3.5 py-2 rounded-xl bg-brand-green text-white text-xs font-extrabold flex items-center gap-1"
              >
                <Check size={14} />
                <span>Guardar</span>
              </button>
            </div>
          )}
        </div>

        <div className="border-t border-gray-100 pt-3">
          <button
            type="button"
            onClick={() => navigate('/actualizar-password')}
            className="w-full flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gray-100 text-gray-800 flex items-center justify-center shrink-0">
                <Lock size={18} />
              </div>
              <div>
                <p className="text-xs text-gray-400">Seguridad de la cuenta</p>
                <p className="text-sm font-bold text-gray-900">Cambiar mi contraseña</p>
              </div>
            </div>
            <ChevronRight size={17} className="text-gray-400" />
          </button>
        </div>
      </div>

      {/* Cambio a modo conductor */}
      <button
        type="button"
        onClick={pasarAConductor}
        className="w-full bg-[#0F172A] text-white rounded-3xl p-5 flex items-center justify-between text-left shadow-md"
      >
        <div className="flex items-center gap-3.5 pr-2">
          <div className="w-11 h-11 rounded-2xl bg-brand-green text-white flex items-center justify-center shrink-0">
            <Car size={22} />
          </div>
          <div>
            <h4 className="text-sm font-extrabold">Activar Modo Conductor</h4>
            <p className="text-xs text-gray-400 mt-0.5">
              Registra tu vehículo y documentos para publicar rutas compartidas.
            </p>
          </div>
        </div>
        <ChevronRight size={18} className="text-gray-400 shrink-0" />
      </button>
    </div>
  );
}
