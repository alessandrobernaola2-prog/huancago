import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  ChevronRight,
  Car,
  FileCheck2,
  Route,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Lock,
} from 'lucide-react';
import BottomNav from '../../components/layout/BottomNav';
import SidebarDrawer from '../../components/layout/SidebarDrawer';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';
import { useAuth } from '../../context/authStore';
import { LUGARES_HUANCAYO } from '../../utils/haversine';

export default function HomeConductor() {
  const navigate = useNavigate();
  const { usuario, conductorVerificado } = useAuth();

  const [drawerAbierto, setDrawerAbierto] = useState(false);

  const nombreConductor = usuario?.nombres || 'Conductor';
  const estadoExpediente = usuario?.estado_expediente || 'incompleto';

  const iniciarCreacionRuta = (lugarDestino = null) => {
    if (!conductorVerificado) {
      navigate('/conductor/verificacion?bloqueo=1');
      return;
    }

    if (lugarDestino) {
      sessionStorage.setItem(
        'huancago_destino_preseleccionado',
        JSON.stringify(lugarDestino)
      );
    } else {
      sessionStorage.removeItem('huancago_destino_preseleccionado');
    }
    navigate('/conductor/nueva-ruta');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-28 max-w-md mx-auto p-6">
      {/* Barra Superior con LogoHuancaGo */}
      <div className="flex items-center justify-between mb-5">
        <LogoHuancaGo variant="full" size="sm" />
        <div
          onClick={() => navigate('/conductor/perfil')}
          className="flex items-center gap-2.5 bg-white px-3 py-1.5 rounded-full border border-gray-200 shadow-sm cursor-pointer"
        >
          <div className="w-7 h-7 rounded-full bg-[#0F172A] text-white font-extrabold text-xs flex items-center justify-center">
            {nombreConductor.charAt(0).toUpperCase()}
          </div>
          <span className="text-xs font-bold text-gray-800 max-w-[100px] truncate">
            {nombreConductor}
          </span>
        </div>
      </div>

      {/* Banner de Seguridad del Expediente del Conductor */}
      <div
        onClick={() => navigate('/conductor/verificacion')}
        className={`mb-5 p-4 rounded-3xl border flex items-start justify-between gap-3 cursor-pointer ${
          conductorVerificado
            ? 'bg-emerald-50 border-emerald-200'
            : estadoExpediente === 'rechazado'
            ? 'bg-red-50 border-red-200'
            : 'bg-amber-50 border-amber-200'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              conductorVerificado
                ? 'bg-brand-green text-white'
                : estadoExpediente === 'rechazado'
                ? 'bg-red-500 text-white'
                : 'bg-amber-500 text-white'
            }`}
          >
            {conductorVerificado ? (
              <ShieldCheck size={20} />
            ) : estadoExpediente === 'rechazado' ? (
              <AlertTriangle size={20} />
            ) : (
              <Clock size={20} />
            )}
          </div>
          <div>
            <span
              className={`text-[10px] font-extrabold uppercase tracking-wider block ${
                conductorVerificado
                  ? 'text-emerald-800'
                  : estadoExpediente === 'rechazado'
                  ? 'text-red-700'
                  : 'text-amber-800'
              }`}
            >
              {conductorVerificado
                ? 'Conductor Verificado y Habilitado'
                : estadoExpediente === 'en_revision'
                ? 'Expediente en Revisión Administrativa'
                : estadoExpediente === 'rechazado'
                ? 'Expediente Observado'
                : 'Documentación Pendiente'}
            </span>
            <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">
              {conductorVerificado
                ? `Vehículo ${usuario?.placa || ''} autorizado para publicar rutas activas.`
                : estadoExpediente === 'rechazado'
                ? usuario?.motivo_rechazo || 'Revisa y vuelve a subir los documentos observados.'
                : 'La publicación de rutas se habilitará en cuanto un administrador verifique tus documentos.'}
            </p>
          </div>
        </div>
        <ChevronRight size={18} className="text-gray-400 shrink-0 mt-2" />
      </div>

      {/* Tarjeta Principal: Publicar Ruta */}
      <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-brand-green">
            RUTAS POR CALLES EN TIEMPO REAL
          </span>
          <h1 className="text-xl font-extrabold text-gray-900 mt-0.5">
            ¿Hacia dónde conduces hoy?
          </h1>
        </div>

        <button
          type="button"
          onClick={() => iniciarCreacionRuta(null)}
          className="w-full flex items-center justify-between bg-[#F8FAFC] hover:bg-gray-100/80 border border-gray-200/80 rounded-2xl px-4 py-3.5 text-left transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-brand-green shrink-0" />
            <span className="text-sm font-bold text-gray-600 truncate">
              Seleccionar partida, parada y destino...
            </span>
          </div>
          <Search size={18} className="text-gray-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => iniciarCreacionRuta(null)}
          className={`w-full font-extrabold py-4 rounded-2xl shadow-sm transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-2 ${
            conductorVerificado
              ? 'bg-brand-green hover:bg-brand-dark text-white'
              : 'bg-[#0F172A] text-white'
          }`}
        >
          {!conductorVerificado && <Lock size={15} />}
          <span>
            {conductorVerificado
              ? 'Trazar y Publicar Ruta'
              : 'Completar Verificación para Publicar'}
          </span>
        </button>
      </div>

      {/* Corredores Universitarios */}
      <div className="mt-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-extrabold text-gray-900 text-base">
            Destinos universitarios frecuentes
          </h3>
          <button
            type="button"
            onClick={() => navigate('/conductor/rutas')}
            className="text-xs font-bold text-brand-green flex items-center"
          >
            <span>Mis salidas</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="space-y-2.5">
          {[
            {
              titulo: 'Universidad Continental',
              sub: 'Av. San Carlos 1980 • Corredor Este',
              destinoObj: LUGARES_HUANCAYO[0],
            },
            {
              titulo: 'UNCP - Ciudad Universitaria',
              sub: 'Av. Mariscal Castilla • El Tambo',
              destinoObj: LUGARES_HUANCAYO[1],
            },
            {
              titulo: 'Real Plaza / Centro Huancayo',
              sub: 'Av. Ferrocarril / Calle Real',
              destinoObj: LUGARES_HUANCAYO[6],
            },
          ].map((item) => (
            <button
              key={item.titulo}
              type="button"
              onClick={() => iniciarCreacionRuta(item.destinoObj)}
              className="w-full bg-white p-4 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between text-left hover:border-brand-green/50 transition-all"
            >
              <div className="flex items-center gap-3.5 min-w-0 pr-2">
                <div className="w-10 h-10 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center shrink-0">
                  <Plus size={20} />
                </div>
                <div className="min-w-0">
                  <h4 className="font-extrabold text-gray-900 text-sm truncate">
                    {item.titulo}
                  </h4>
                  <p className="text-xs text-gray-500 truncate mt-0.5">{item.sub}</p>
                </div>
              </div>
              <ChevronRight size={18} className="text-gray-400 shrink-0" />
            </button>
          ))}
        </div>
      </div>

      {/* Gestión Rápida */}
      <div className="mt-6 grid grid-cols-3 gap-3 text-center">
        <button
          type="button"
          onClick={() => navigate('/conductor/rutas')}
          className="bg-white p-3.5 rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center"
        >
          <div className="w-11 h-11 rounded-2xl bg-brand-green text-white flex items-center justify-center">
            <Route size={20} />
          </div>
          <span className="text-xs font-extrabold text-gray-800 mt-2">Mis Rutas</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/conductor/vehiculo')}
          className="bg-white p-3.5 rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#0F172A] text-white flex items-center justify-center">
            <Car size={20} />
          </div>
          <span className="text-xs font-extrabold text-gray-800 mt-2">Mi Vehículo</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/conductor/verificacion')}
          className="bg-white p-3.5 rounded-3xl border border-gray-100 shadow-sm flex flex-col items-center"
        >
          <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
            <FileCheck2 size={20} />
          </div>
          <span className="text-xs font-extrabold text-gray-800 mt-2">Expediente</span>
        </button>
      </div>

      <SidebarDrawer
        abierto={drawerAbierto}
        onClose={() => setDrawerAbierto(false)}
        rolActual="conductor"
      />
      <BottomNav rol="conductor" onOpenDrawer={() => setDrawerAbierto(true)} />
    </div>
  );
}
