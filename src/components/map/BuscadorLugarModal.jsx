import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Search,
  MapPin,
  Navigation,
  GraduationCap,
  ShoppingBag,
  Cross,
  Compass,
  Loader2,
  X,
} from 'lucide-react';
import { LUGARES_HUANCAYO } from '../../utils/haversine';
import {
  buscarDireccionesHuancayo,
  geocodificarInverso,
  estaDentroDeHuancayo,
} from '../../services/routingService';

export default function BuscadorLugarModal({
  abierto,
  titulo = 'Seleccionar ubicación',
  placeholder = 'Busca cualquier calle, avenida, universidad o lugar...',
  valorActual = null,
  onClose,
  onSelectLugar,
  onElegirEnMapa,
}) {
  const [query, setQuery] = useState('');
  const [resultadosRemotos, setResultadosRemotos] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const [cargandoGps, setCargandoGps] = useState(false);
  const [filtroCat, setFiltroCat] = useState('todos');
  const inputRef = useRef(null);

  useEffect(() => {
    if (abierto) {
      const t = setTimeout(() => inputRef.current?.focus(), 100);
      return () => clearTimeout(t);
    }
  }, [abierto]);

  useEffect(() => {
    if (!abierto || !query.trim()) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const lista = await buscarDireccionesHuancayo(query, controller.signal);
      if (!controller.signal.aborted) {
        setResultadosRemotos(lista);
        setBuscando(false);
      }
    }, 260);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, abierto]);

  if (!abierto) return null;

  const resultados = query.trim()
    ? resultadosRemotos
    : filtroCat === 'todos'
    ? LUGARES_HUANCAYO
    : LUGARES_HUANCAYO.filter((l) => l.categoria === filtroCat);

  const cerrarModal = () => {
    setQuery('');
    setBuscando(false);
    onClose();
  };

  const elegirLugar = (lugar) => {
    setQuery('');
    setBuscando(false);
    onSelectLugar(lugar);
  };

  const usarUbicacionGps = () => {
    if (!('geolocation' in navigator)) {
      alert('Tu navegador no soporta geolocalización.');
      return;
    }

    setCargandoGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        if (estaDentroDeHuancayo(latitude, longitude)) {
          const lugarReal = await geocodificarInverso(latitude, longitude);
          setCargandoGps(false);
          elegirLugar(lugarReal);
        } else {
          // Si prueba desde otra ciudad, ubicamos en el corazón universitario de Huancayo
          const puntoHuancayo = await geocodificarInverso(-12.0545, -75.2185);
          setCargandoGps(false);
          elegirLugar(puntoHuancayo);
        }
      },
      () => {
        setCargandoGps(false);
        elegirLugar(LUGARES_HUANCAYO[13]); // Av. Daniel A. Carrión
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const renderIconoCategoria = (cat) => {
    switch (cat) {
      case 'universidad':
        return <GraduationCap size={18} className="text-brand-green" />;
      case 'comercial':
        return <ShoppingBag size={18} className="text-amber-500" />;
      case 'salud':
        return <Cross size={18} className="text-red-500" />;
      default:
        return <MapPin size={18} className="text-gray-600" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-white max-w-md mx-auto flex flex-col animate-fadeIn">
      {/* Cabecera estilo Uber con buscador en vivo */}
      <div className="p-4 pb-3 border-b border-gray-100 shadow-xs space-y-3 bg-white">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={cerrarModal}
            className="w-10 h-10 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-800 shrink-0"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="flex-1">
            <h2 className="text-base font-extrabold text-gray-900 leading-tight">{titulo}</h2>
            {valorActual?.nombre && (
              <p className="text-[11px] text-gray-400 truncate">
                Actual: {valorActual.nombre}
              </p>
            )}
          </div>
        </div>

        {/* Barra de búsqueda de cualquier calle o lugar */}
        <div className="flex items-center gap-2.5 bg-[#F1F5F9] border-2 border-transparent focus-within:border-gray-900 focus-within:bg-white rounded-2xl px-3.5 py-3 transition-all">
          <Search size={18} className="text-gray-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              setBuscando(Boolean(val.trim()));
            }}
            placeholder={placeholder}
            className="w-full bg-transparent text-sm font-semibold text-gray-900 placeholder:text-gray-400 focus:outline-none"
          />
          {buscando && <Loader2 size={16} className="text-brand-green animate-spin shrink-0" />}
          {query && !buscando && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setBuscando(false);
              }}
              className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 shrink-0"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Acciones rápidas estilo Uber: GPS actual y Fijar en el mapa */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            disabled={cargandoGps}
            onClick={usarUbicacionGps}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs transition-colors"
          >
            {cargandoGps ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Navigation size={15} className="fill-blue-600" />
            )}
            <span>Mi ubicación GPS</span>
          </button>

          {onElegirEnMapa && (
            <button
              type="button"
              onClick={() => {
                cerrarModal();
                onElegirEnMapa();
              }}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-brand-light hover:bg-emerald-100 text-emerald-800 font-bold text-xs transition-colors"
            >
              <Compass size={15} className="text-brand-green" />
              <span>Fijar en el mapa</span>
            </button>
          )}
        </div>

        {/* Chips de categorías rápidas cuando no está escribiendo */}
        {!query && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {[
              { id: 'todos', label: 'Todo Huancayo' },
              { id: 'universidad', label: 'Universidades' },
              { id: 'comercial', label: 'Malls y Mercados' },
              { id: 'avenida', label: 'Avenidas y Cruces' },
              { id: 'salud', label: 'Hospitales' },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setFiltroCat(c.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 transition-all ${
                  filtroCat === c.id
                    ? 'bg-gray-900 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Lista de resultados (Catálogo local + Calles OpenStreetMap en tiempo real) */}
      <div className="flex-1 overflow-y-auto divide-y divide-gray-100 px-2">
        {resultados.length === 0 && !buscando ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-bold text-gray-700">
              No encontramos esa dirección exacta
            </p>
            <p className="text-xs text-gray-400">
              Prueba escribiendo la calle o avenida (ej. &ldquo;Jr. Puno&rdquo;, &ldquo;Av. San Carlos&rdquo;) o usa &ldquo;Fijar en el mapa&rdquo;.
            </p>
          </div>
        ) : (
          resultados.map((item, idx) => (
            <button
              key={item.id || `${item.nombre}-${idx}`}
              type="button"
              onClick={() => elegirLugar(item)}
              className="w-full flex items-center gap-3.5 p-3.5 hover:bg-gray-50 active:bg-gray-100 text-left transition-colors rounded-2xl"
            >
              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                {renderIconoCategoria(item.categoria)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-extrabold text-gray-900 truncate">
                    {item.nombre}
                  </h4>
                  {item.fuente === 'osm' && (
                    <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-brand-green shrink-0">
                      Calle
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 truncate mt-0.5">
                  {item.direccion ? `${item.direccion} • ${item.zona || ''}` : item.zona}
                </p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
