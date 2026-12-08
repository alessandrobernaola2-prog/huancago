import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Compass,
  Calendar,
  Car,
  Wallet,
  ShieldCheck,
  FileCheck2,
  LogOut,
  ChevronRight,
  Star,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/authStore';
import LogoHuancaGo from '../ui/LogoHuancaGo';

export default function SidebarDrawer({ abierto, onClose, rolActual }) {
  const navigate = useNavigate();
  const { usuario, rolActivo, conductorVerificado, cambiarRol, cerrarSesion } = useAuth();

  if (!abierto) return null;

  const rol = rolActual || rolActivo || 'pasajero';
  const nombreMostrar = usuario?.nombres
    ? `${usuario.nombres} ${usuario.apellidos || ''}`.trim()
    : 'Usuario HuancaGo';
  const calificacion = Number(usuario?.calificacion || 5.0).toFixed(1);
  const viajes = Number(usuario?.total_viajes || 0);
  const esAdmin = usuario?.rol_actual === 'admin' || usuario?.es_admin === true;

  const alternarModo = async () => {
    const nuevoRol = rol === 'pasajero' ? 'conductor' : 'pasajero';
    await cambiarRol(nuevoRol);
    onClose();
    navigate(nuevoRol === 'conductor' ? '/conductor/inicio' : '/pasajero/inicio');
  };

  const manejarSalir = async () => {
    await cerrarSesion();
    onClose();
    navigate('/');
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-4/5 max-w-xs bg-white h-full shadow-2xl p-6 flex flex-col justify-between z-10">
        <div>
          {/* Cabecera con Marca Oficial */}
          <div className="flex items-center justify-between mb-5">
            <LogoHuancaGo variant="full" size="sm" />
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:text-gray-800"
            >
              <X size={18} />
            </button>
          </div>

          {/* Tarjeta Perfil Superior */}
          <div
            onClick={() => {
              onClose();
              navigate(rol === 'conductor' ? '/conductor/perfil' : '/pasajero/perfil');
            }}
            className="bg-[#F8FAFC] p-4 rounded-3xl flex items-center justify-between cursor-pointer border border-gray-100"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[#0F172A] text-white font-extrabold text-lg flex items-center justify-center shrink-0">
                {nombreMostrar.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h3 className="font-extrabold text-gray-900 text-sm truncate">
                  {nombreMostrar}
                </h3>
                <div className="flex items-center gap-1 text-xs text-gray-500 mt-0.5">
                  <Star size={12} className="text-amber-400 fill-amber-400 shrink-0" />
                  <span className="font-semibold text-gray-700">{calificacion}</span>
                  <span>• {viajes} viajes</span>
                </div>
                {rol === 'conductor' ? (
                  <p
                    className={`text-[10px] font-extrabold uppercase mt-0.5 ${
                      conductorVerificado ? 'text-brand-green' : 'text-amber-600'
                    }`}
                  >
                    {conductorVerificado
                      ? 'Expediente Verificado'
                      : `Estado: ${usuario?.estado_expediente || 'En revisión'}`}
                  </p>
                ) : (
                  usuario?.universidad && (
                    <p className="text-[10px] font-bold text-brand-green truncate mt-0.5">
                      {usuario.universidad}
                    </p>
                  )
                )}
              </div>
            </div>
            <ChevronRight size={18} className="text-gray-400 shrink-0" />
          </div>

          {/* Lista Menú Principal */}
          <p className="text-[11px] font-bold text-gray-400 tracking-wider uppercase mt-6 mb-2.5 px-2">
            Navegación
          </p>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(rol === 'conductor' ? '/conductor/inicio' : '/pasajero/inicio');
              }}
              className="w-full flex items-center justify-between p-3 rounded-2xl bg-gray-100/80 text-gray-900 font-bold text-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-brand-green text-white flex items-center justify-center">
                  <Compass size={18} />
                </div>
                <span>{rol === 'conductor' ? 'Panel Conductor' : 'Mapa y Rutas'}</span>
              </div>
              <ChevronRight size={16} className="text-gray-400" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(rol === 'conductor' ? '/conductor/rutas' : '/pasajero/rutas');
              }}
              className="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-gray-50 text-gray-700 font-semibold text-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center">
                  <Calendar size={18} />
                </div>
                <span>{rol === 'conductor' ? 'Gestión de Salidas' : 'Mis Reservas'}</span>
              </div>
              <ChevronRight size={16} className="text-gray-400" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(rol === 'conductor' ? '/conductor/billetera' : '/pasajero/billetera');
              }}
              className="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-gray-50 text-gray-700 font-semibold text-sm"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                  <Wallet size={18} />
                </div>
                <span>{rol === 'conductor' ? 'Billetera y Retiros' : 'Pagos y Ahorro'}</span>
              </div>
              <ChevronRight size={16} className="text-gray-400" />
            </button>

            {rol === 'conductor' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/conductor/vehiculo');
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-gray-50 text-gray-700 font-semibold text-sm"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center">
                      <Car size={18} />
                    </div>
                    <span>Mi Vehículo</span>
                  </div>
                  <ChevronRight size={16} className="text-gray-400" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/conductor/verificacion');
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-gray-50 text-gray-700 font-semibold text-sm"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center">
                      <FileCheck2 size={18} />
                    </div>
                    <span>Expediente Documental</span>
                  </div>
                  <ChevronRight size={16} className="text-gray-400" />
                </button>
              </>
            )}

            {esAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/admin');
                }}
                className="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-gray-50 text-gray-700 font-semibold text-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#0F172A] text-white flex items-center justify-center">
                    <ShieldCheck size={18} />
                  </div>
                  <span>Consola Administrativa</span>
                </div>
                <ChevronRight size={16} className="text-gray-400" />
              </button>
            )}
          </div>
        </div>

        {/* Pie del Drawer: Cambio de Rol y Cerrar Sesión */}
        <div className="space-y-3 pt-4 border-t border-gray-100">
          <div className="flex items-center justify-between px-2 py-1">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-brand-light text-brand-green flex items-center justify-center">
                <Car size={18} />
              </div>
              <span className="font-bold text-sm text-gray-800">
                {rol === 'pasajero' ? 'Modo Conductor' : 'Modo Pasajero'}
              </span>
            </div>
            <button
              type="button"
              onClick={alternarModo}
              className="px-3.5 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-700"
            >
              Cambiar
            </button>
          </div>

          <button
            type="button"
            onClick={manejarSalir}
            className="w-full flex items-center justify-between px-2 py-2 text-red-600 font-bold text-sm"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                <LogOut size={18} />
              </div>
              <span>Cerrar Sesión</span>
            </div>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
