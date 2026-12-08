import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  Car,
  GraduationCap,
  CheckCircle2,
  Loader2,
  AlertCircle,
  UserPlus,
} from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import {
  useAuth,
  REGEX_CORREO_INSTITUCIONAL,
  verificarPerfilCompleto,
} from '../../context/authStore';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';

function traducirErrorAuth(mensaje = '') {
  const msg = mensaje.toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos. Verifica tus datos o regístrate si aún no tienes cuenta.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Debes confirmar tu correo electrónico desde el enlace enviado a tu bandeja antes de iniciar sesión.';
  }
  if (msg.includes('too many requests') || msg.includes('rate limit')) {
    return 'Demasiados intentos seguidos. Espera unos segundos e inténtalo nuevamente.';
  }
  return mensaje || 'No se pudo iniciar sesión. Inténtalo nuevamente.';
}

export default function LoginOTP() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { authUser, rolActivo, cambiarRol, recargarPerfil } = useAuth();

  const rolInicial = searchParams.get('rol') || rolActivo || 'pasajero';

  const [modoRol, setModoRol] = useState(rolInicial);
  const [vistaRecuperacion, setVistaRecuperacion] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [exitoRecuperacion, setExitoRecuperacion] = useState(false);
  const [cargando, setCargando] = useState(false);

  const redirigirPostAutenticacion = useCallback(
    async (rolSeleccionado) => {
      const perfil = await recargarPerfil();
      if (verificarPerfilCompleto(perfil, rolSeleccionado)) {
        navigate(
          rolSeleccionado === 'conductor' ? '/conductor/inicio' : '/pasajero/inicio',
          { replace: true }
        );
      } else {
        navigate(`/registro?rol=${rolSeleccionado}`, { replace: true });
      }
    },
    [recargarPerfil, navigate]
  );

  useEffect(() => {
    if (authUser && !vistaRecuperacion) {
      redirigirPostAutenticacion(modoRol);
    }
  }, [authUser, modoRol, vistaRecuperacion, redirigirPostAutenticacion]);

  const validarEmail = (correo, rol) => {
    const limpio = correo.trim().toLowerCase();
    if (rol === 'pasajero') {
      return REGEX_CORREO_INSTITUCIONAL.test(limpio);
    }
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio);
  };

  const manejarLoginConPassword = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!validarEmail(email, modoRol)) {
      if (modoRol === 'pasajero') {
        setErrorMsg(
          'Para ingresar como Pasajero usa tu correo institucional (@continental.edu.pe o @uncp.edu.pe).'
        );
      } else {
        setErrorMsg('Ingresa una dirección de correo electrónico válida.');
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setCargando(true);
    try {
      await cambiarRol(modoRol);

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        setErrorMsg(traducirErrorAuth(error.message));
      } else {
        await redirigirPostAutenticacion(modoRol);
      }
    } finally {
      setCargando(false);
    }
  };

  const manejarRecuperarPassword = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setExitoRecuperacion(false);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Ingresa tu correo electrónico registrado para recuperar tu contraseña.');
      return;
    }

    setCargando(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        {
          redirectTo: `${window.location.origin}/actualizar-password`,
        }
      );

      if (error) {
        setErrorMsg(traducirErrorAuth(error.message));
      } else {
        setExitoRecuperacion(true);
      }
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 flex flex-col justify-between max-w-md mx-auto">
      <div>
        {/* Barra Superior con LogoHuancaGo */}
        <div className="flex items-center justify-between mb-7">
          <button
            type="button"
            onClick={() =>
              vistaRecuperacion
                ? (setVistaRecuperacion(false), setErrorMsg(''), setExitoRecuperacion(false))
                : navigate('/')
            }
            className="w-10 h-10 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-700 hover:bg-gray-50"
          >
            <ArrowLeft size={19} />
          </button>
          <LogoHuancaGo variant="full" size="sm" />
          <div className="w-10" />
        </div>

        {!vistaRecuperacion ? (
          <>
            {/* Selector Pasajero / Conductor */}
            <div className="grid grid-cols-2 bg-gray-200/70 p-1 rounded-2xl mb-7">
              <button
                type="button"
                onClick={() => {
                  setModoRol('pasajero');
                  setErrorMsg('');
                }}
                className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  modoRol === 'pasajero'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-500'
                }`}
              >
                <GraduationCap size={16} />
                <span>Pasajero</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setModoRol('conductor');
                  setErrorMsg('');
                }}
                className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  modoRol === 'conductor'
                    ? 'bg-white text-brand-green shadow-sm'
                    : 'text-gray-500'
                }`}
              >
                <Car size={16} />
                <span>Conductor</span>
              </button>
            </div>

            <h1 className="text-2xl font-extrabold text-gray-900">
              {modoRol === 'pasajero' ? 'Iniciar Sesión Estudiantil' : 'Iniciar Sesión Conductor'}
            </h1>
            <p className="text-sm text-gray-500 mt-1 leading-relaxed">
              {modoRol === 'pasajero'
                ? 'Ingresa tu correo institucional UC o UNCP y tu contraseña personal.'
                : 'Ingresa tu correo registrado y tu contraseña para gestionar tus rutas.'}
            </p>

            <form onSubmit={manejarLoginConPassword} className="mt-6 space-y-4">
              {/* Campo Correo */}
              <div className="bg-white p-4 rounded-2xl border border-gray-200 focus-within:border-brand-green transition-colors">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                  {modoRol === 'pasajero' ? 'Correo Institucional' : 'Correo Electrónico'}
                </label>
                <div className="flex items-center gap-3">
                  <Mail size={18} className="text-gray-400 shrink-0" />
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      modoRol === 'pasajero'
                        ? 'codigo@continental.edu.pe'
                        : 'conductor@correo.com'
                    }
                    className="w-full text-sm font-semibold text-gray-900 focus:outline-none bg-transparent"
                  />
                </div>
              </div>

              {/* Campo Contraseña */}
              <div className="bg-white p-4 rounded-2xl border border-gray-200 focus-within:border-brand-green transition-colors">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Contraseña
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setVistaRecuperacion(true);
                      setErrorMsg('');
                    }}
                    className="text-[11px] font-bold text-brand-green hover:underline"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <Lock size={18} className="text-gray-400 shrink-0" />
                  <input
                    type={mostrarPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Ingresa tu contraseña"
                    className="w-full text-sm font-semibold text-gray-900 focus:outline-none bg-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPassword(!mostrarPassword)}
                    className="text-gray-400 hover:text-gray-700 shrink-0"
                    aria-label="Mostrar u ocultar contraseña"
                  >
                    {mostrarPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {modoRol === 'pasajero' && (
                <div className="flex items-center gap-2.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-100 px-3.5 py-3 rounded-xl">
                  <ShieldCheck size={17} className="shrink-0 text-brand-green" />
                  <span>
                    Exclusivo para correos <b>@continental.edu.pe</b> y <b>@uncp.edu.pe</b>
                  </span>
                </div>
              )}

              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-100 text-xs text-red-600 font-semibold flex items-start gap-2">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={cargando}
                className="w-full bg-brand-green hover:bg-brand-dark disabled:opacity-60 text-white font-extrabold py-4 rounded-2xl shadow-sm transition-all text-sm flex items-center justify-center gap-2"
              >
                {cargando && <Loader2 size={17} className="animate-spin" />}
                <span>{cargando ? 'Iniciando sesión...' : 'Iniciar Sesión'}</span>
              </button>
            </form>
          </>
        ) : (
          /* Vista de Recuperación de Contraseña */
          <div className="mt-2">
            <h1 className="text-2xl font-extrabold text-gray-900">
              Recuperar Contraseña
            </h1>
            <p className="text-sm text-gray-500 mt-1 leading-relaxed">
              Te enviaremos un enlace seguro a tu correo para que definas una nueva contraseña.
            </p>

            {exitoRecuperacion ? (
              <div className="mt-6 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center mx-auto">
                  <CheckCircle2 size={26} />
                </div>
                <h3 className="font-extrabold text-gray-900 text-lg">
                  Enlace de recuperación enviado
                </h3>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Revisa la bandeja de entrada de <b>{email}</b> y abre el enlace para actualizar tu contraseña.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setVistaRecuperacion(false);
                    setExitoRecuperacion(false);
                  }}
                  className="text-xs font-extrabold text-brand-green pt-2"
                >
                  Volver a Iniciar Sesión
                </button>
              </div>
            ) : (
              <form onSubmit={manejarRecuperarPassword} className="mt-6 space-y-4">
                <div className="bg-white p-4 rounded-2xl border border-gray-200 focus-within:border-brand-green">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                    Correo Registrado
                  </label>
                  <div className="flex items-center gap-3">
                    <Mail size={18} className="text-gray-400 shrink-0" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="tu.correo@continental.edu.pe"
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
                  disabled={cargando}
                  className="w-full bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white font-extrabold py-4 rounded-2xl text-sm flex items-center justify-center gap-2"
                >
                  {cargando && <Loader2 size={17} className="animate-spin" />}
                  <span>Enviar enlace de recuperación</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Enlace directo al registro con contraseña */}
      {!vistaRecuperacion && (
        <div className="pt-6 border-t border-gray-200/70 space-y-3">
          <p className="text-center text-xs text-gray-500 font-medium">
            ¿Todavía no tienes una cuenta en HuancaGo?
          </p>
          <button
            type="button"
            onClick={() => navigate(`/registro?rol=${modoRol}`)}
            className="w-full py-3.5 rounded-2xl bg-[#0F172A] hover:bg-slate-800 text-white font-extrabold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
          >
            <UserPlus size={16} />
            <span>Crear cuenta nueva ({modoRol})</span>
          </button>
        </div>
      )}
    </div>
  );
}
