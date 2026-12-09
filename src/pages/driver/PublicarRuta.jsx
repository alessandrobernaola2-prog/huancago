import React, { useState, useCallback, useMemo } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import {
  X,
  ArrowLeft,
  Plus,
  Minus,
  CheckCircle2,
  Banknote,
  Trash2,
  Route,
  ShieldCheck,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import MapaHuancayo from '../../components/map/MapaHuancayo';
import BuscadorLugarModal from '../../components/map/BuscadorLugarModal';
import { LUGARES_HUANCAYO, calcularTarifaHuancaGo } from '../../utils/haversine';
import { supabase } from '../../services/supabaseClient';
import { useAuth } from '../../context/authStore';

export default function PublicarRuta() {
  const navigate = useNavigate();
  const { authUser, usuario, conductorVerificado, porcentajeConductor, porcentajeComision } =
    useAuth();

  const [paso, setPaso] = useState(1);

  const [origen, setOrigen] = useState(LUGARES_HUANCAYO[13]);
  const [destino, setDestino] = useState(() => {
    try {
      const pre = sessionStorage.getItem('huancago_destino_preseleccionado');
      if (pre) {
        sessionStorage.removeItem('huancago_destino_preseleccionado');
        return JSON.parse(pre);
      }
    } catch {
      // Valor inicial por defecto
    }
    return LUGARES_HUANCAYO[0];
  });

  const [paradaIntermedia, setParadaIntermedia] = useState(null);
  const [modalCampo, setModalCampo] = useState(null);
  const [modoPinMapa, setModoPinMapa] = useState(null);

  const [infoRutaVial, setInfoRutaVial] = useState(null);
  const [precioManual, setPrecioManual] = useState(null);
  const capacidadMax = Math.min(6, Math.max(1, Number(usuario?.vehiculoObj?.capacidad_total || 4)));
  const [asientos, setAsientos] = useState(capacidadMax);
  const [publicando, setPublicando] = useState(false);
  const [errorPublicar, setErrorPublicar] = useState('');

  const manejarRutaCalculada = useCallback((datos) => {
    setInfoRutaVial(datos);
  }, []);

  const sugerencia = useMemo(() => {
    return calcularTarifaHuancaGo(
      origen.lat,
      origen.lng,
      destino.lat,
      destino.lng,
      infoRutaVial?.distanciaKm || null,
      1,
      infoRutaVial?.duracionMin || null
    );
  }, [origen, destino, infoRutaVial]);

  const paradasArray = useMemo(
    () => (paradaIntermedia ? [paradaIntermedia] : []),
    [paradaIntermedia]
  );

  // Bloqueo estricto de seguridad: no se permite publicar sin estado_expediente === 'verificado'
  if (!conductorVerificado) {
    return <Navigate to="/conductor/verificacion?bloqueo=1" replace />;
  }

  const precioAsiento = precioManual !== null ? precioManual : sugerencia.tarifaUnitaria;

  const ajustarPrecio = (delta) => {
    setPrecioManual(Math.max(1.0, Number((precioAsiento + delta).toFixed(2))));
  };

  const gananciaBruta = Number((precioAsiento * asientos).toFixed(2));
  const gananciaNetaChofer = Number(
    ((gananciaBruta * porcentajeConductor) / 100).toFixed(2)
  );

  const publicarViajeReal = async () => {
    if (!authUser?.id || !conductorVerificado || publicando) return;
    setPublicando(true);
    setErrorPublicar('');

    try {
      const nombreChofer = `${usuario?.nombres || ''} ${usuario?.apellidos || ''}`.trim();
      const resumenAuto = usuario?.vehiculoObj
        ? `${usuario.vehiculoObj.marca_modelo} (${usuario.vehiculoObj.color})`
        : usuario?.vehiculo || 'Vehículo Verificado';
      const placaAuto = usuario?.vehiculoObj?.placa || usuario?.placa || '';

      const payloadCompleto = {
        conductor_id: authUser.id,
        conductor_nombre: nombreChofer,
        vehiculo_resumen: resumenAuto,
        vehiculo_placa: placaAuto,
        origen_nombre: origen.nombre,
        origen_lat: origen.lat,
        origen_lng: origen.lng,
        destino_nombre: destino.nombre,
        destino_lat: destino.lat,
        destino_lng: destino.lng,
        parada_intermedia: paradaIntermedia?.nombre || null,
        parada_lat: paradaIntermedia?.lat || null,
        parada_lng: paradaIntermedia?.lng || null,
        auto_lat_actual: origen.lat,
        auto_lng_actual: origen.lng,
        distancia_km: sugerencia.distanciaKm,
        duracion_min: sugerencia.minutos,
        asientos_totales: asientos,
        asientos_disponibles: asientos,
        precio_sugerido: precioAsiento,
        estado: 'activo',
      };

      let idViajeCreado = null;
      const { data: insertado, error } = await supabase
        .from('viajes')
        .insert([payloadCompleto])
        .select('id')
        .maybeSingle();

      if (error) {
        // Fallback compatible si aún no se agregaron columnas opcionales
        const { data: insMin, error: errMin } = await supabase
          .from('viajes')
          .insert([
            {
              conductor_id: authUser.id,
              origen_nombre: origen.nombre,
              origen_lat: origen.lat,
              origen_lng: origen.lng,
              destino_nombre: destino.nombre,
              destino_lat: destino.lat,
              destino_lng: destino.lng,
              auto_lat_actual: origen.lat,
              auto_lng_actual: origen.lng,
              asientos_disponibles: asientos,
              precio_sugerido: precioAsiento,
              estado: 'activo',
            },
          ])
          .select('id')
          .maybeSingle();
        if (errMin) throw errMin;
        idViajeCreado = insMin?.id || null;
      } else {
        idViajeCreado = insertado?.id || null;
      }

      if (idViajeCreado) {
        navigate(`/conductor/en-ruta/${idViajeCreado}`, { replace: true });
      } else {
        navigate('/conductor/rutas', { replace: true });
      }
    } catch (err) {
      setErrorPublicar(err.message);
    } finally {
      setPublicando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] max-w-md mx-auto flex flex-col justify-between">
      {/* PASO 1: TRAZAR RUTA POR CALLES */}
      {paso === 1 && !modoPinMapa && (
        <div className="h-screen flex flex-col justify-between">
          <div className="relative h-[44vh] w-full">
            <div className="absolute top-5 left-4 z-30">
              <button
                type="button"
                onClick={() => navigate('/conductor/inicio')}
                className="w-10 h-10 rounded-2xl bg-white shadow-md border border-gray-100 flex items-center justify-center text-gray-800"
              >
                <X size={20} />
              </button>
            </div>
            <MapaHuancayo
              origen={origen}
              paradas={paradasArray}
              destino={destino}
              colorRuta="#2563EB"
              onRutaCalculada={manejarRutaCalculada}
            />
          </div>

          <div className="flex-1 bg-white rounded-t-[32px] -mt-6 z-20 p-5 shadow-2xl border-t border-gray-100 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h1 className="text-lg font-extrabold text-gray-900">
                  Itinerario de Ruta
                </h1>
                <span className="text-xs font-extrabold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full">
                  {sugerencia.distanciaKm} km • {sugerencia.minutos} min
                </span>
              </div>

              {infoRutaVial?.resumenCalles && (
                <div className="flex items-center gap-2 text-xs text-gray-600 bg-[#F8FAFC] px-3 py-2 rounded-xl border border-gray-100">
                  <Route size={14} className="text-blue-600 shrink-0" />
                  <span className="truncate font-semibold">{infoRutaVial.resumenCalles}</span>
                </div>
              )}

              <div className="bg-[#F8FAFC] p-3.5 rounded-3xl border border-gray-200/80 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setPrecioManual(null);
                    setModalCampo('origen');
                  }}
                  className="w-full flex items-center justify-between bg-white border border-gray-200/70 rounded-2xl px-3.5 py-2.5 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-brand-green shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase text-gray-400">
                        Punto de partida
                      </span>
                      <span className="block text-sm font-bold text-gray-900 truncate">
                        {origen.nombre}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-blue-600 shrink-0 pl-2">
                    Editar
                  </span>
                </button>

                {paradaIntermedia ? (
                  <div className="flex items-center justify-between bg-blue-50/70 border border-blue-200 rounded-2xl px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => setModalCampo('parada')}
                      className="flex items-center gap-3 min-w-0 text-left flex-1"
                    >
                      <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 shrink-0" />
                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase text-blue-600">
                          Parada intermedia
                        </span>
                        <span className="block text-xs font-extrabold text-gray-900 truncate">
                          {paradaIntermedia.nombre}
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setParadaIntermedia(null)}
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg shrink-0"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setModalCampo('parada')}
                    className="flex items-center gap-2 text-xs font-extrabold text-brand-green px-2 py-1"
                  >
                    <div className="w-5 h-5 rounded-full bg-brand-light flex items-center justify-center">
                      <Plus size={13} />
                    </div>
                    <span>Agregar parada intermedia</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setPrecioManual(null);
                    setModalCampo('destino');
                  }}
                  className="w-full flex items-center justify-between bg-white border border-gray-200/70 rounded-2xl px-3.5 py-2.5 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase text-gray-400">
                        Destino final
                      </span>
                      <span className="block text-sm font-bold text-gray-900 truncate">
                        {destino.nombre}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-blue-600 shrink-0 pl-2">
                    Editar
                  </span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPaso(2)}
              className="w-full mt-4 bg-brand-green hover:bg-brand-dark text-white font-extrabold py-4 rounded-2xl shadow-sm text-xs uppercase tracking-wider"
            >
              Continuar a asientos y tarifa
            </button>
          </div>
        </div>
      )}

      {modoPinMapa && (
        <div className="h-screen w-full relative">
          <MapaHuancayo
            origen={origen}
            destino={destino}
            modoSeleccionMapa={modoPinMapa}
            onConfirmarPuntoMapa={(lugar) => {
              if (modoPinMapa === 'origen') setOrigen(lugar);
              if (modoPinMapa === 'parada') setParadaIntermedia(lugar);
              if (modoPinMapa === 'destino') setDestino(lugar);
              setModoPinMapa(null);
            }}
            onCancelarSeleccionMapa={() => setModoPinMapa(null)}
          />
        </div>
      )}

      {/* PASO 2: TARIFA Y ASIENTOS */}
      {paso === 2 && (
        <div className="p-6 flex flex-col justify-between min-h-screen">
          <div>
            <button
              type="button"
              onClick={() => setPaso(1)}
              className="w-10 h-10 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-700 mb-5"
            >
              <ArrowLeft size={19} />
            </button>

            <h1 className="text-2xl font-extrabold text-gray-900 mb-1">
              Tarifa y Asientos
            </h1>
            <p className="text-xs text-gray-500 mb-5">
              Recibes el <b>{porcentajeConductor}%</b> directo en tu billetera (comisión de plataforma: {porcentajeComision}%).
            </p>

            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm text-center space-y-4">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400">
                TARIFA POR ASIENTO
              </span>

              <div className="flex items-center justify-center gap-6">
                <button
                  type="button"
                  onClick={() => ajustarPrecio(-0.3)}
                  className="w-12 h-12 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700"
                >
                  <Minus size={20} />
                </button>

                <span className="text-4xl font-extrabold text-gray-900">
                  S/ {precioAsiento.toFixed(2)}
                </span>

                <button
                  type="button"
                  onClick={() => ajustarPrecio(0.3)}
                  className="w-12 h-12 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700"
                >
                  <Plus size={20} />
                </button>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                <CheckCircle2 size={14} />
                <span>
                  Sugerido ({sugerencia.distanciaKm} km): S/{' '}
                  {sugerencia.tarifaUnitaria.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm mt-4 space-y-4">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 block">
                ASIENTOS DISPONIBLES EN ESTA SALIDA
              </span>

              <div className="grid grid-cols-6 gap-2">
                {[1, 2, 3, 4, 5, 6].map((num) => (
                  <button
                    key={num}
                    type="button"
                    disabled={num > capacidadMax}
                    onClick={() => setAsientos(num)}
                    className={`py-3.5 rounded-2xl font-extrabold text-base border transition-all disabled:opacity-30 ${
                      asientos === num
                        ? 'bg-brand-green text-white border-brand-green shadow-md'
                        : 'bg-[#F8FAFC] text-gray-800 border-gray-100 hover:bg-gray-100'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>

              <div className="border-t border-gray-100 pt-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>Recaudación total ({asientos} asientos)</span>
                  <span className="font-bold text-gray-800">
                    S/ {gananciaBruta.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-gray-800">
                    <Banknote size={16} className="text-brand-green" />
                    <span>Tu ganancia neta ({porcentajeConductor}%)</span>
                  </div>
                  <span className="text-lg font-extrabold text-brand-green">
                    S/ {gananciaNetaChofer.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPaso(3)}
            className="w-full bg-brand-green hover:bg-brand-dark text-white font-extrabold py-4 rounded-2xl shadow-sm text-xs uppercase tracking-wider"
          >
            Revisar mapa y confirmar
          </button>
        </div>
      )}

      {/* PASO 3: REVISIÓN FINAL Y PUBLICACIÓN EN VIVO */}
      {paso === 3 && (
        <div className="relative h-screen w-full overflow-hidden flex flex-col">
          <div className="absolute top-5 left-4 z-30">
            <button
              type="button"
              onClick={() => setPaso(2)}
              className="w-11 h-11 rounded-2xl bg-white shadow-md border border-gray-100 flex items-center justify-center text-gray-800"
            >
              <ArrowLeft size={21} />
            </button>
          </div>

          <div className="flex-1 w-full">
            <MapaHuancayo
              origen={origen}
              paradas={paradasArray}
              destino={destino}
              colorRuta="#2563EB"
              onRutaCalculada={manejarRutaCalculada}
            />
          </div>

          <div className="bg-white rounded-t-[32px] shadow-2xl p-6 z-20 -mt-6 border-t border-gray-100 space-y-4">
            <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto" />

            <div className="flex items-start justify-between">
              <div className="min-w-0 pr-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-emerald-800 bg-brand-light px-2.5 py-0.5 rounded-full">
                  <ShieldCheck size={12} className="text-brand-green" />
                  <span>Conductor Verificado</span>
                </span>
                <h2 className="text-lg font-extrabold text-gray-900 truncate mt-1">
                  Hacia {destino.nombre}
                </h2>
                <p className="text-xs font-semibold text-gray-500 mt-0.5">
                  {sugerencia.minutos} min • {sugerencia.distanciaKm} km • {asientos} asientos
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-xl font-extrabold text-gray-900">
                  <span className="text-brand-green text-sm">S/ </span>
                  {precioAsiento.toFixed(2)}
                </span>
                <span className="block text-[11px] text-gray-400">por asiento</span>
              </div>
            </div>

            <div className="bg-[#F8FAFC] rounded-2xl p-3.5 space-y-2 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
                <span className="font-bold text-gray-800 truncate">{origen.nombre}</span>
              </div>
              {paradaIntermedia && (
                <div className="flex items-center gap-2.5 pl-1">
                  <span className="w-2 h-2 rounded-sm bg-amber-500 shrink-0" />
                  <span className="font-semibold text-gray-600 truncate">
                    Parada: {paradaIntermedia.nombre}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
                <span className="font-bold text-gray-800 truncate">{destino.nombre}</span>
              </div>
            </div>

            {errorPublicar && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-xs text-red-600 font-semibold flex items-start gap-2">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{errorPublicar}</span>
              </div>
            )}

            <button
              type="button"
              disabled={publicando}
              onClick={publicarViajeReal}
              className="w-full bg-brand-green hover:bg-brand-dark disabled:opacity-60 text-white font-extrabold py-4 rounded-2xl shadow-md text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              {publicando && <Loader2 size={16} className="animate-spin" />}
              <span>
                {publicando ? 'Publicando ruta...' : 'Publicar Ruta Activa'}
              </span>
            </button>
          </div>
        </div>
      )}

      <BuscadorLugarModal
        abierto={Boolean(modalCampo)}
        titulo={
          modalCampo === 'origen'
            ? '¿Desde qué calle sales?'
            : modalCampo === 'parada'
            ? 'Agregar parada intermedia'
            : '¿Hacia qué calle o campus vas?'
        }
        valorActual={
          modalCampo === 'origen'
            ? origen
            : modalCampo === 'parada'
            ? paradaIntermedia
            : destino
        }
        onClose={() => setModalCampo(null)}
        onSelectLugar={(lugar) => {
          if (modalCampo === 'origen') setOrigen(lugar);
          if (modalCampo === 'parada') setParadaIntermedia(lugar);
          if (modalCampo === 'destino') setDestino(lugar);
          setModalCampo(null);
        }}
        onElegirEnMapa={() => setModoPinMapa(modalCampo)}
      />
    </div>
  );
}
