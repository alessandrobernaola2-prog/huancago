import React from 'react';

const MAPA_TAMANOS = {
  xs: { caja: 28, texto: 'text-base', sub: 'text-[9px]' },
  sm: { caja: 34, texto: 'text-lg', sub: 'text-[9px]' },
  md: { caja: 40, texto: 'text-xl', sub: 'text-[10px]' },
  lg: { caja: 48, texto: 'text-2xl', sub: 'text-[10px]' },
  xl: { caja: 56, texto: 'text-3xl', sub: 'text-[11px]' },
};

/**
 * Logo oficial vectorial de HuancaGo (Movilidad y Carpooling Universitario)
 * Paleta oficial: Esmeralda #00C853 y Pizarra Oscuro #0F172A
 */
export default function LogoHuancaGo({
  variant = 'full', // 'full' | 'iconOnly'
  size = 'md',
  invertText = false,
  showTagline = false,
  className = '',
}) {
  const cfg = MAPA_TAMANOS[size] || MAPA_TAMANOS.md;

  const isotipo = (
    <svg
      width={cfg.caja}
      height={cfg.caja}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 select-none"
      aria-label="HuancaGo Isotipo"
    >
      {/* Base geométrica minimalista #0F172A */}
      <rect width="48" height="48" rx="14" fill="#0F172A" />
      <rect
        x="1"
        y="1"
        width="46"
        height="46"
        rx="13"
        stroke="#1E293B"
        strokeWidth="1.5"
      />

      {/* Trazo de ruta compartida dinámica (estiliza una H + vía urbana en #00C853) */}
      <path
        d="M15 33V17C15 15.3431 16.3431 14 18 14"
        stroke="#FFFFFF"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M15 24.5H26.5C30.0899 24.5 33 21.5899 33 18V15"
        stroke="#00C853"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M33 33V24.5"
        stroke="#00C853"
        strokeWidth="3.8"
        strokeLinecap="round"
      />

      {/* Flecha direccional superior de destino */}
      <path
        d="M28.5 18L33 13.5L37.5 18"
        stroke="#00C853"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Nodos de conexión origen/pasajero compartido */}
      <circle cx="15" cy="33" r="3.5" fill="#FFFFFF" />
      <circle cx="33" cy="33" r="3.5" fill="#00C853" />
    </svg>
  );

  if (variant === 'iconOnly') {
    return <div className={`inline-flex items-center ${className}`}>{isotipo}</div>;
  }

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {isotipo}
      <div className="leading-none">
        <div className={`font-black tracking-tight ${cfg.texto}`}>
          <span className={invertText ? 'text-white' : 'text-[#0F172A]'}>Huanca</span>
          <span className="text-[#00C853]">Go</span>
        </div>
        {showTagline && (
          <span
            className={`block font-bold uppercase tracking-widest mt-1 ${cfg.sub} ${
              invertText ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            Carpool Universitario
          </span>
        )}
      </div>
    </div>
  );
}
