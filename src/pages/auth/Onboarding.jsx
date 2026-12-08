import React from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Car, ChevronRight, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth, verificarPerfilCompleto } from '../../context/authStore';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';

export default function Onboarding() {
  const navigate = useNavigate();
  const { authUser, usuario, cambiarRol } = useAuth();

  const elegirExperiencia = async (rol) => {
    await cambiarRol(rol);

    if (!authUser) {
      navigate(`/login?rol=${rol}`);
      return;
    }

    if (verificarPerfilCompleto(usuario, rol)) {
      navigate(rol === 'conductor' ? '/conductor/inicio' : '/pasajero/inicio');
    } else {
      navigate(`/registro?rol=${rol}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between p-6 max-w-md mx-auto">
      {/* Cabecera Oficial de Marca */}
      <div>
        <div className="flex items-center justify-between mt-2 mb-9">
          <LogoHuancaGo variant="full" size="md" showTagline />

          <button
            type="button"
            onClick={() => navigate('/login')}
            className="px-3.5 py-2 rounded-full bg-white border border-gray-200 shadow-sm flex items-center gap-1.5 text-xs font-bold text-gray-800 hover:bg-gray-50 transition-colors"
          >
            <LogIn size={15} />
            <span>{authUser ? (usuario?.nombres || 'Mi Cuenta') : 'Iniciar sesión'}</span>
          </button>
        </div>

        <div className="inline-flex items-center gap-1.5 bg-brand-light text-emerald-900 text-[11px] font-extrabold px-3 py-1.5 rounded-full mb-3">
          <ShieldCheck size={14} className="text-brand-green" />
          <span>COMUNIDAD UNIVERSITARIA VERIFICADA</span>
        </div>

        <h1 className="text-3xl font-extrabold text-[#0F172A] tracking-tight leading-tight">
          Viajes compartidos <br /> seguros en Huancayo
        </h1>
        <p className="text-gray-500 text-sm mt-2.5 leading-relaxed">
          Conecta con rutas reales por calles hacia la Universidad Continental y la UNCP dividiendo el costo de cada traslado.
        </p>
      </div>

      {/* Selección de Experiencia */}
      <div className="space-y-4 my-auto py-6">
        <button
          type="button"
          onClick={() => elegirExperiencia('pasajero')}
          className="w-full bg-white p-6 rounded-3xl border border-gray-100 shadow-sm hover:shadow-md hover:border-brand-blueIcon/40 transition-all flex items-center justify-between text-left group"
        >
          <div className="flex items-start gap-4 pr-3">
            <div className="w-14 h-14 rounded-2xl bg-brand-blueLight text-brand-blueIcon flex items-center justify-center shrink-0 mt-0.5">
              <User size={26} strokeWidth={2.2} />
            </div>
            <div>
              <span className="text-[11px] font-extrabold tracking-wider text-brand-blueIcon uppercase">
                ESTUDIANTES UC Y UNCP
              </span>
              <h2 className="text-xl font-extrabold text-gray-900 mt-0.5">
                Viajar como Pasajero
              </h2>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                Reserva tu asiento compartido en tiempo real con pago protegido vía Mercado Pago y Yape.
              </p>
            </div>
          </div>
          <div className="w-9 h-9 rounded-full bg-gray-50 group-hover:bg-gray-100 flex items-center justify-center text-gray-400 shrink-0">
            <ChevronRight size={18} />
          </div>
        </button>

        <button
          type="button"
          onClick={() => elegirExperiencia('conductor')}
          className="w-full bg-white p-6 rounded-3xl border border-gray-100 shadow-sm hover:shadow-md hover:border-brand-green/40 transition-all flex items-center justify-between text-left group"
        >
          <div className="flex items-start gap-4 pr-3">
            <div className="w-14 h-14 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center shrink-0 mt-0.5">
              <Car size={26} strokeWidth={2.2} />
            </div>
            <div>
              <span className="text-[11px] font-extrabold tracking-wider text-brand-green uppercase">
                CONDUCTORES VERIFICADOS
              </span>
              <h2 className="text-xl font-extrabold text-gray-900 mt-0.5">
                Publicar Rutas
              </h2>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                Comparte los asientos libres de tu vehículo y recibe tus ganancias liquidadas a Yape o Plin.
              </p>
            </div>
          </div>
          <div className="w-9 h-9 rounded-full bg-gray-50 group-hover:bg-gray-100 flex items-center justify-center text-gray-400 shrink-0">
            <ChevronRight size={18} />
          </div>
        </button>
      </div>

      <p className="text-center text-xs font-medium text-gray-400">
        HuancaGo • Plataforma de Movilidad Universitaria
      </p>
    </div>
  );
}
