import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Star,
  Calendar,
  Car,
  ChevronRight,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/authStore';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';

export default function PerfilConductor() {
  const navigate = useNavigate();
  const { usuario, conductorVerificado } = useAuth();

  const nombre = usuario?.nombres
    ? `${usuario.nombres} ${usuario.apellidos || ''}`.trim()
    : 'Conductor';
  const correo = usuario?.correo || '';
  const telefono = usuario?.telefono || '';
  const auto = usuario?.vehiculoObj;

  const docs = usuario?.docs_verificados || {};
  const docsSubidos = [
    Boolean(usuario?.doc_dni_url || docs.dni),
    Boolean(usuario?.doc_licencia_url || docs.licencia),
    Boolean(usuario?.doc_soat_url || docs.soat),
    Boolean(usuario?.doc_auto_url || docs.fotoAuto),
  ].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-white pb-12 max-w-md mx-auto">
      <div className="p-6 pb-0">
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => navigate('/conductor/inicio')}
            className="w-10 h-10 rounded-full bg-[#F8FAFC] border border-gray-200 flex items-center justify-center text-gray-800"
          >
            <ArrowLeft size={19} />
          </button>
          <LogoHuancaGo variant="full" size="sm" />
          <div className="w-10" />
        </div>

        <div className="grid grid-cols-2 border-b border-gray-100 text-center">
          <button
            type="button"
            className="py-3 text-xs font-extrabold text-gray-900 border-b-2 border-brand-green"
          >
            Perfil Conductor
          </button>
          <button
            type="button"
            onClick={() => navigate('/conductor/billetera')}
            className="py-3 text-xs font-semibold text-gray-400"
          >
            Billetera y Retiros
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-2xl bg-[#0F172A] text-white font-extrabold text-2xl flex items-center justify-center shrink-0">
            {nombre.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold text-gray-900 truncate">{nombre}</h2>
            <div className="flex items-center gap-1.5 text-xs font-bold text-gray-500 mt-0.5">
              <span>DNI {usuario?.dni || '-'}</span>
              <span>•</span>
              <Star size={13} className="text-amber-400 fill-amber-400" />
              <span className="text-gray-800">
                {Number(usuario?.calificacion || 5.0).toFixed(1)}
              </span>
            </div>
          </div>
        </div>

        {/* Estado del Expediente */}
        <div
          onClick={() => navigate('/conductor/verificacion')}
          className={`rounded-3xl p-5 border space-y-2 cursor-pointer ${
            conductorVerificado
              ? 'bg-emerald-50 border-emerald-200'
              : 'bg-[#F8FAFC] border-amber-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
              {conductorVerificado ? (
                <ShieldCheck size={16} className="text-brand-green" />
              ) : (
                <Clock size={16} className="text-amber-600" />
              )}
              <span>
                Estado: {conductorVerificado ? 'Verificado' : usuario?.estado_expediente || 'Pendiente'}
              </span>
            </span>
            <span className="text-xs font-extrabold text-brand-green">
              {docsSubidos}/4 docs
            </span>
          </div>
          <p className="text-xs text-gray-600 leading-relaxed">
            {conductorVerificado
              ? 'Tienes autorización activa para publicar rutas compartidas.'
              : 'Revisa o actualiza tus documentos para obtener la aprobación del administrador.'}
          </p>
        </div>

        {/* Estadísticas */}
        <div className="border-t border-gray-100 pt-5">
          <h3 className="text-sm font-extrabold text-gray-900 mb-3">
            Actividad en la plataforma
          </h3>
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center shrink-0">
              <Calendar size={20} />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-gray-900">
                {usuario?.total_viajes || 0} viajes completados
              </h4>
              <p className="text-xs text-gray-500">
                Licencia MTC: {usuario?.licencia_conducir || 'Por registrar'}
              </p>
            </div>
          </div>
        </div>

        {/* Vehículo */}
        <div className="border-t border-gray-100 pt-5">
          <h3 className="text-sm font-extrabold text-gray-900 mb-3">Vehículo vinculado</h3>
          <div
            onClick={() => navigate('/conductor/vehiculo')}
            className="flex items-center justify-between cursor-pointer hover:bg-gray-50 p-2.5 -mx-2.5 rounded-2xl transition-colors"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-gray-100 text-gray-800 flex items-center justify-center shrink-0">
                <Car size={20} />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-gray-900">
                  {auto?.marca_modelo || 'Registrar vehículo'}
                </h4>
                <p className="text-xs text-gray-500">
                  {auto
                    ? `${auto.color} • Placa ${auto.placa} • ${auto.capacidad_total} asientos`
                    : 'Completa los datos de tu auto'}
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </div>
        </div>

        {/* Contacto */}
        <div className="border-t border-gray-100 pt-5 space-y-3.5">
          <h3 className="text-sm font-extrabold text-gray-900">Datos de contacto y cobro</h3>

          <div className="flex items-center gap-3 min-w-0">
            <CheckCircle2 size={19} className="text-brand-green shrink-0" />
            <div className="min-w-0">
              <h4 className="text-xs font-extrabold text-gray-900">Correo autenticado</h4>
              <p className="text-xs text-gray-500 truncate">{correo}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <CheckCircle2 size={19} className="text-brand-green shrink-0" />
            <div>
              <h4 className="text-xs font-extrabold text-gray-900">Celular Yape / Plin</h4>
              <p className="text-xs text-gray-500">{telefono}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/actualizar-password')}
            className="w-full flex items-center justify-between pt-2 text-left"
          >
            <div className="flex items-center gap-3">
              <Lock size={19} className="text-gray-700 shrink-0" />
              <div>
                <h4 className="text-xs font-extrabold text-gray-900">
                  Contraseña de acceso
                </h4>
                <p className="text-xs text-gray-500">Actualizar mi contraseña personal</p>
              </div>
            </div>
            <ChevronRight size={17} className="text-gray-400" />
          </button>
        </div>
      </div>
    </div>
  );
}
