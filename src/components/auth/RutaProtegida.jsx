import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth, verificarPerfilCompleto } from '../../context/authStore';
import LogoHuancaGo from '../ui/LogoHuancaGo';

export default function RutaProtegida({
  children,
  rolRequerido = null,
  requierePerfilCompleto = true,
  requiereExpedienteVerificado = false,
}) {
  const location = useLocation();
  const { authUser, usuario, rolActivo, cargandoAuth, conductorVerificado } = useAuth();

  if (cargandoAuth) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 max-w-md mx-auto">
        <LogoHuancaGo variant="full" size="lg" />
        <div className="mt-5 flex items-center gap-2.5">
          <div className="w-4 h-4 rounded-full border-2 border-brand-light border-t-brand-green animate-spin" />
          <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
            Verificando sesión...
          </span>
        </div>
      </div>
    );
  }

  const rolObjetivo = rolRequerido || rolActivo || 'pasajero';

  // 1. Exigir sesión activa de Supabase Auth
  if (!authUser) {
    return (
      <Navigate
        to={`/login?rol=${rolObjetivo}`}
        state={{ from: location.pathname }}
        replace
      />
    );
  }

  // 2. Exigir perfil completo en public.perfiles antes de acceder al mapa u operaciones
  if (requierePerfilCompleto) {
    const completo = verificarPerfilCompleto(usuario, rolObjetivo);
    if (!completo) {
      return <Navigate to={`/registro?rol=${rolObjetivo}`} replace />;
    }
  }

  // 3. Bloqueo de seguridad para conductores: no pueden publicar ni iniciar ruta si estado_expediente !== 'verificado'
  if (requiereExpedienteVerificado && !conductorVerificado) {
    return <Navigate to="/conductor/verificacion?bloqueo=1" replace />;
  }

  return children;
}
