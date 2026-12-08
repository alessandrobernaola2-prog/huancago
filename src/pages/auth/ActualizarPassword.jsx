import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import { useAuth } from '../../context/authStore';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';

export default function ActualizarPassword() {
  const navigate = useNavigate();
  const { rolActivo } = useAuth();

  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [mostrar, setMostrar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [actualizado, setActualizado] = useState(false);

  const manejarActualizar = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (nuevaPassword.length < 6) {
      setErrorMsg('La nueva contraseña debe tener como mínimo 6 caracteres.');
      return;
    }

    if (nuevaPassword !== confirmarPassword) {
      setErrorMsg('Las contraseñas ingresadas no coinciden.');
      return;
    }

    setGuardando(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: nuevaPassword,
      });

      if (error) {
        setErrorMsg(error.message);
      } else {
        setActualizado(true);
      }
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 max-w-md mx-auto flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-8">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-700"
          >
            <ArrowLeft size={19} />
          </button>
          <LogoHuancaGo variant="full" size="sm" />
          <div className="w-10" />
        </div>

        <h1 className="text-2xl font-extrabold text-gray-900">
          Configurar Contraseña
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Establece tu nueva contraseña personal para iniciar sesión en HuancaGo.
        </p>

        {actualizado ? (
          <div className="mt-8 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center mx-auto">
              <CheckCircle2 size={30} />
            </div>
            <div>
              <h3 className="font-extrabold text-gray-900 text-lg">
                Contraseña actualizada
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Tu nueva contraseña quedó guardada de forma segura en tu cuenta.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                navigate(
                  rolActivo === 'conductor' ? '/conductor/inicio' : '/pasajero/inicio',
                  { replace: true }
                )
              }
              className="w-full bg-brand-green hover:bg-brand-dark text-white font-extrabold py-4 rounded-2xl text-xs uppercase tracking-wider"
            >
              Continuar a mi cuenta
            </button>
          </div>
        ) : (
          <form onSubmit={manejarActualizar} className="mt-6 space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-gray-200 focus-within:border-brand-green">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                Nueva Contraseña (mín. 6 caracteres)
              </label>
              <div className="flex items-center gap-3">
                <Lock size={18} className="text-gray-400 shrink-0" />
                <input
                  type={mostrar ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={nuevaPassword}
                  onChange={(e) => setNuevaPassword(e.target.value)}
                  placeholder="Nueva contraseña"
                  className="w-full text-sm font-semibold text-gray-900 focus:outline-none bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => setMostrar(!mostrar)}
                  className="text-gray-400 hover:text-gray-700 shrink-0"
                >
                  {mostrar ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-gray-200 focus-within:border-brand-green">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                Confirmar Nueva Contraseña
              </label>
              <div className="flex items-center gap-3">
                <Lock size={18} className="text-gray-400 shrink-0" />
                <input
                  type={mostrar ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmarPassword}
                  onChange={(e) => setConfirmarPassword(e.target.value)}
                  placeholder="Repite la contraseña"
                  className="w-full text-sm font-semibold text-gray-900 focus:outline-none bg-transparent"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-100 text-xs text-red-600 font-semibold flex items-start gap-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={guardando}
              className="w-full bg-brand-green hover:bg-brand-dark disabled:opacity-60 text-white font-extrabold py-4 rounded-2xl text-sm flex items-center justify-center gap-2"
            >
              {guardando && <Loader2 size={17} className="animate-spin" />}
              <span>Guardar Nueva Contraseña</span>
            </button>
          </form>
        )}
      </div>

      <p className="text-center text-xs text-gray-400">
        Seguridad de Cuenta • HuancaGo
      </p>
    </div>
  );
}
