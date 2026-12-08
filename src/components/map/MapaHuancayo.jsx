import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Popup,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import { Navigation, Check, X, Loader2, Route, Layers } from 'lucide-react';
import {
  obtenerRutaPorCalles,
  geocodificarInverso,
  aproximarLugarInstantaneo,
  estaDentroDeHuancayo,
} from '../../services/routingService';

const ARRAY_VACIO = [];
const cacheIconos = new Map();

const iconoOrigenUber = L.divIcon({
  className: 'uber-origin-marker',
  html: `<div style="position:relative; display:flex; align-items:center; justify-content:center; width:30px; height:30px;">
           <div style="position:absolute; width:30px; height:30px; background:rgba(0,200,83,0.22); border-radius:9999px;"></div>
           <div style="width:16px; height:16px; background:#0F172A; border:3px solid white; border-radius:9999px; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 6px rgba(0,0,0,0.35);">
             <div style="width:5px; height:5px; background:#00C853; border-radius:9999px;"></div>
           </div>
         </div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const iconoDestinoUber = L.divIcon({
  className: 'uber-dest-marker',
  html: `<div style="display:flex; align-items:center; justify-content:center; width:28px; height:28px; background:#EF4444; color:white; font-weight:900; font-size:11px; border:2.5px solid white; border-radius:8px; box-shadow:0 3px 10px rgba(239,68,68,0.4);">
           B
         </div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function obtenerIconoParada(numero = 1) {
  const key = `parada-${numero}`;
  if (!cacheIconos.has(key)) {
    cacheIconos.set(
      key,
      L.divIcon({
        className: 'uber-stop-marker',
        html: `<div style="display:flex; align-items:center; justify-content:center; width:24px; height:24px; background:#2563EB; color:white; font-weight:800; font-size:10px; border:2px solid white; border-radius:7px; box-shadow:0 2px 6px rgba(37,99,235,0.4);">
                 P${numero}
               </div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      })
    );
  }
  return cacheIconos.get(key);
}

function obtenerIconoAuto(etiqueta = '3 libres', destacado = false) {
  const key = `auto-${etiqueta}-${destacado ? '1' : '0'}`;
  if (!cacheIconos.has(key)) {
    const colorBorde = destacado ? '#00C853' : '#0F172A';
    cacheIconos.set(
      key,
      L.divIcon({
        className: 'uber-car-marker',
        html: `<div style="position:relative; display:flex; flex-direction:column; align-items:center;">
                 <div style="background:${colorBorde}; color:white; font-size:9px; font-weight:800; padding:1.5px 6px; border-radius:999px; white-space:nowrap; margin-bottom:2px; box-shadow:0 2px 4px rgba(0,0,0,0.22); letter-spacing:0.02em;">
                   ${etiqueta}
                 </div>
                 <div style="width:32px; height:32px; background:#0F172A; border:2.5px solid ${
                   destacado ? '#00C853' : '#FFFFFF'
                 }; border-radius:10px; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 10px rgba(15,23,42,0.32);">
                   <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00C853" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                     <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
                     <circle cx="7" cy="17" r="2" fill="#FFFFFF" />
                     <path d="M9 17h6" />
                     <circle cx="17" cy="17" r="2" fill="#FFFFFF" />
                   </svg>
                 </div>
               </div>`,
        iconSize: [52, 50],
        iconAnchor: [26, 32],
      })
    );
  }
  return cacheIconos.get(key);
}

// Encuadra el mapa UNA SOLA VEZ por cada cambio real de coordenadas, sin bloquear el zoom del usuario
function ControladorCamara({
  clavePuntos,
  coordenadasRuta,
  origenLat,
  origenLng,
  tieneDestino,
  centroManual,
  modoSeleccionMapa,
}) {
  const map = useMap();
  const ultimoEncuadreRef = useRef('');

  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 100);
    return () => clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (modoSeleccionMapa) return;

    const llaveActual = coordenadasRuta?.length
      ? `${clavePuntos}|ruta`
      : `${clavePuntos}|base`;

    if (ultimoEncuadreRef.current === llaveActual) return;
    ultimoEncuadreRef.current = llaveActual;

    if (coordenadasRuta && coordenadasRuta.length > 1) {
      const bounds = L.latLngBounds(coordenadasRuta);
      map.fitBounds(bounds, {
        paddingTopLeft: [40, 70],
        paddingBottomRight: [40, 60],
        maxZoom: 16,
        animate: true,
        duration: 0.45,
      });
    } else if (!tieneDestino && origenLat && origenLng) {
      map.setView([origenLat, origenLng], 15, { animate: false });
    }
  }, [clavePuntos, coordenadasRuta, origenLat, origenLng, tieneDestino, modoSeleccionMapa, map]);

  useEffect(() => {
    if (centroManual) {
      map.flyTo(centroManual, 16, { duration: 0.6 });
    }
  }, [centroManual, map]);

  return null;
}

function DetectorInteraccionMapa({
  activoPinCentral,
  onCentroCambiado,
  permitirClickMapa,
  onClickMapa,
}) {
  const map = useMapEvents({
    moveend: () => {
      if (activoPinCentral && onCentroCambiado) {
        const c = map.getCenter();
        onCentroCambiado(c.lat, c.lng);
      }
    },
    click: (e) => {
      if (!activoPinCentral && permitirClickMapa && onClickMapa) {
        onClickMapa(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
}

const MapaHuancayo = React.memo(function MapaHuancayo({
  origen = { lat: -12.0545, lng: -75.2185, nombre: 'Av. Daniel A. Carrión' },
  paradas = ARRAY_VACIO,
  destino = null,
  colorRuta = '#00C853',
  vehiculosCercanos = ARRAY_VACIO,
  posicionAutoVivo = null,
  modoSeleccionMapa = null,
  onConfirmarPuntoMapa = null,
  onCancelarSeleccionMapa = null,
  permitirClickMapa = false,
  onPuntoClickMapa = null,
  onRutaCalculada = null,
  mostrarResumenSuperior = true,
}) {
  const [centroManual, setCentroManual] = useState(null);
  const [estiloMapa, setEstiloMapa] = useState('calles');
  const [datosRutaInterna, setDatosRutaInterna] = useState(null);

  const [lugarPinCentral, setLugarPinCentral] = useState(null);
  const [resolviendoCalle, setResolviendoCalle] = useState(false);

  const onRutaRef = useRef(onRutaCalculada);
  const onPuntoClickRef = useRef(onPuntoClickMapa);
  const ultimaClaveCalculadaRef = useRef('');
  const debouncePinTimerRef = useRef(null);
  const abortInversoRef = useRef(null);

  useEffect(() => {
    onRutaRef.current = onRutaCalculada;
    onPuntoClickRef.current = onPuntoClickMapa;
  });

  // Clave primitiva estable: inmune a nuevas referencias de objetos o arreglos en el padre
  const clavePuntos = useMemo(() => {
    const partes = [];
    if (origen?.lat != null && origen?.lng != null) {
      partes.push(`${Number(origen.lat).toFixed(5)},${Number(origen.lng).toFixed(5)}`);
    }
    if (Array.isArray(paradas)) {
      for (let i = 0; i < paradas.length; i++) {
        const p = paradas[i];
        if (p?.lat != null && p?.lng != null) {
          partes.push(`${Number(p.lat).toFixed(5)},${Number(p.lng).toFixed(5)}`);
        }
      }
    }
    if (destino?.lat != null && destino?.lng != null) {
      partes.push(`${Number(destino.lat).toFixed(5)},${Number(destino.lng).toFixed(5)}`);
    }
    return partes.join(';');
  }, [origen, paradas, destino]);

  const cantidadPuntos = useMemo(
    () => (clavePuntos ? clavePuntos.split(';').length : 0),
    [clavePuntos]
  );

  // Trazado vial OSRM: se ejecuta EXCLUSIVAMENTE cuando cambian las coordenadas reales (clavePuntos)
  useEffect(() => {
    if (cantidadPuntos < 2) {
      ultimaClaveCalculadaRef.current = '';
      return;
    }

    if (ultimaClaveCalculadaRef.current === clavePuntos) {
      return;
    }

    let cancelado = false;
    const puntosParseados = clavePuntos.split(';').map((par) => {
      const [latStr, lngStr] = par.split(',');
      return { lat: parseFloat(latStr), lng: parseFloat(lngStr) };
    });

    obtenerRutaPorCalles(puntosParseados).then((res) => {
      if (cancelado || !res) return;
      ultimaClaveCalculadaRef.current = clavePuntos;
      setDatosRutaInterna({ clave: clavePuntos, ...res });
      if (onRutaRef.current) {
        onRutaRef.current(res);
      }
    });

    return () => {
      cancelado = true;
    };
  }, [clavePuntos, cantidadPuntos]);

  const datosRuta =
    cantidadPuntos >= 2 && datosRutaInterna?.clave === clavePuntos
      ? datosRutaInterna
      : null;
  const cargandoRuta = cantidadPuntos >= 2 && !datosRuta;

  // Modo "Fijar en el mapa" con debounce y cancelación para no saturar red al arrastrar
  const manejarCambioCentroMapa = useCallback((lat, lng) => {
    setLugarPinCentral(aproximarLugarInstantaneo(lat, lng));
    setResolviendoCalle(true);

    if (debouncePinTimerRef.current) {
      clearTimeout(debouncePinTimerRef.current);
    }
    if (abortInversoRef.current) {
      abortInversoRef.current.abort();
    }

    debouncePinTimerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortInversoRef.current = controller;
      const lugarExacto = await geocodificarInverso(lat, lng, controller.signal);
      if (!controller.signal.aborted) {
        setLugarPinCentral(lugarExacto);
        setResolviendoCalle(false);
      }
    }, 320);
  }, []);

  // Clic directo en el mapa: respuesta INSTANTÁNEA (0 ms) + refinamiento de nombre en segundo plano
  const manejarClickDirectoMapa = useCallback((lat, lng) => {
    if (!onPuntoClickRef.current) return;
    const aproximado = aproximarLugarInstantaneo(lat, lng);
    onPuntoClickRef.current(aproximado);

    geocodificarInverso(lat, lng).then((exacto) => {
      if (onPuntoClickRef.current && exacto?.nombre) {
        onPuntoClickRef.current(exacto);
      }
    });
  }, []);

  const obtenerMiUbicacion = useCallback(() => {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (estaDentroDeHuancayo(latitude, longitude)) {
          setCentroManual([latitude, longitude]);
          if (modoSeleccionMapa) {
            manejarCambioCentroMapa(latitude, longitude);
          }
        } else {
          setCentroManual([origen.lat, origen.lng]);
        }
      },
      () => setCentroManual([origen.lat, origen.lng]),
      { enableHighAccuracy: false, timeout: 4000, maximumAge: 30000 }
    );
  }, [modoSeleccionMapa, manejarCambioCentroMapa, origen.lat, origen.lng]);

  return (
    <div className="relative w-full h-full select-none">
      <MapContainer
        center={[origen.lat, origen.lng]}
        zoom={15}
        zoomControl={false}
        preferCanvas={true}
        className="w-full h-full z-0"
      >
        {estiloMapa === 'calles' ? (
          <TileLayer
            key="osm-calles"
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
            updateWhenIdle={true}
            keepBuffer={2}
            attribution="&copy; OpenStreetMap"
          />
        ) : (
          <TileLayer
            key="esri-satelite"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            maxZoom={18}
            updateWhenIdle={true}
            attribution="&copy; Esri"
          />
        )}

        <ControladorCamara
          clavePuntos={clavePuntos}
          coordenadasRuta={datosRuta?.coordenadas}
          origenLat={origen?.lat}
          origenLng={origen?.lng}
          tieneDestino={Boolean(destino)}
          centroManual={centroManual}
          modoSeleccionMapa={modoSeleccionMapa}
        />

        <DetectorInteraccionMapa
          activoPinCentral={Boolean(modoSeleccionMapa)}
          onCentroCambiado={manejarCambioCentroMapa}
          permitirClickMapa={permitirClickMapa}
          onClickMapa={manejarClickDirectoMapa}
        />

        {/* Ruta principal por calles en Canvas (60 fps) */}
        {!modoSeleccionMapa && datosRuta?.coordenadas && (
          <>
            <Polyline
              positions={datosRuta.coordenadas}
              pathOptions={{
                color: '#0F172A',
                weight: 7,
                opacity: 0.85,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
            <Polyline
              positions={datosRuta.coordenadas}
              pathOptions={{
                color: colorRuta,
                weight: 4.5,
                opacity: 1,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          </>
        )}

        {/* Marcador Origen */}
        {!modoSeleccionMapa && origen && (
          <Marker position={[origen.lat, origen.lng]} icon={iconoOrigenUber}>
            <Popup>
              <div className="text-xs font-bold">
                Punto de partida: <br />
                <span className="font-normal">{origen.nombre}</span>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Marcadores de Paradas Intermedias */}
        {!modoSeleccionMapa &&
          Array.isArray(paradas) &&
          paradas.map((p, idx) =>
            p?.lat && p?.lng ? (
              <Marker
                key={`parada-${idx}`}
                position={[p.lat, p.lng]}
                icon={obtenerIconoParada(idx + 1)}
              />
            ) : null
          )}

        {/* Marcador Destino */}
        {!modoSeleccionMapa && destino && (
          <Marker position={[destino.lat, destino.lng]} icon={iconoDestinoUber}>
            <Popup>
              <div className="text-xs font-bold">
                Destino: <br />
                <span className="font-normal">{destino.nombre}</span>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Autos compartidos cercanos */}
        {!modoSeleccionMapa &&
          vehiculosCercanos.map((v) =>
            v.auto_lat_actual && v.auto_lng_actual ? (
              <Marker
                key={v.id}
                position={[Number(v.auto_lat_actual), Number(v.auto_lng_actual)]}
                icon={obtenerIconoAuto(`${v.asientos_disponibles} libres`, v.destacado)}
              />
            ) : null
          )}

        {/* Auto en vivo durante seguimiento */}
        {posicionAutoVivo && (
          <Marker
            position={posicionAutoVivo}
            icon={obtenerIconoAuto('En ruta', true)}
          />
        )}
      </MapContainer>

      {/* Píldora flotante superior con el resumen de calles reales */}
      {!modoSeleccionMapa && mostrarResumenSuperior && destino && (
        <div className="absolute top-5 left-20 right-4 z-20 pointer-events-none flex justify-end">
          <div className="bg-white/95 backdrop-blur-sm border border-gray-100 shadow-md rounded-2xl px-3.5 py-2 flex items-center gap-2 max-w-[260px]">
            {cargandoRuta ? (
              <>
                <Loader2 size={14} className="text-brand-green animate-spin shrink-0" />
                <span className="text-[11px] font-bold text-gray-700 truncate">
                  Trazando calles...
                </span>
              </>
            ) : datosRuta ? (
              <>
                <Route size={14} className="text-brand-green shrink-0" />
                <div className="truncate">
                  <p className="text-[11px] font-extrabold text-gray-900 leading-tight">
                    {datosRuta.distanciaKm} km • {datosRuta.duracionMin} min
                  </p>
                  <p className="text-[10px] text-gray-500 truncate">
                    {datosRuta.resumenCalles}
                  </p>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Modo "Fijar en el mapa" */}
      {modoSeleccionMapa && (
        <>
          <div className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center">
            <div className="-mt-9 flex flex-col items-center">
              <div className="bg-gray-900 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full shadow-lg mb-1">
                {modoSeleccionMapa === 'origen'
                  ? 'Punto de recogida'
                  : modoSeleccionMapa === 'parada'
                  ? 'Parada compartida'
                  : 'Punto de destino'}
              </div>
              <div className="w-7 h-7 rounded-full bg-brand-green border-2 border-white shadow-xl flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-white" />
              </div>
              <div className="w-1 h-3 bg-gray-900 rounded-b-full -mt-0.5" />
            </div>
          </div>

          <div className="absolute bottom-4 left-4 right-4 z-30 bg-white rounded-3xl shadow-2xl border border-gray-100 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="min-w-0 pr-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-brand-green">
                  Mueve el mapa a la calle exacta
                </span>
                <h4 className="text-sm font-extrabold text-gray-900 truncate mt-0.5">
                  {lugarPinCentral?.nombre || origen.nombre}
                </h4>
                <p className="text-xs text-gray-400 truncate">
                  {resolviendoCalle
                    ? 'Verificando nombre de calle...'
                    : lugarPinCentral?.direccion || 'Arrastra el mapa para ajustar'}
                </p>
              </div>
              <button
                type="button"
                onClick={onCancelarSeleccionMapa}
                className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                onConfirmarPuntoMapa &&
                onConfirmarPuntoMapa(
                  lugarPinCentral || {
                    nombre: origen.nombre,
                    zona: 'Huancayo, Junín',
                    lat: origen.lat,
                    lng: origen.lng,
                  }
                )
              }
              className="w-full py-3.5 rounded-2xl bg-gray-900 hover:bg-gray-800 text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <Check size={16} />
              Confirmar esta ubicación
            </button>
          </div>
        </>
      )}

      {/* Botones flotantes laterales */}
      <button
        type="button"
        onClick={() =>
          setEstiloMapa((prev) => (prev === 'calles' ? 'satelite' : 'calles'))
        }
        className={`absolute right-4 ${
          modoSeleccionMapa ? 'bottom-56' : 'bottom-24'
        } z-20 w-11 h-11 rounded-full bg-white shadow-lg border border-gray-100 flex items-center justify-center text-gray-700 hover:bg-gray-50 active:scale-95 transition-all`}
        title={estiloMapa === 'calles' ? 'Ver vista satelital' : 'Ver mapa de calles'}
      >
        <Layers size={18} />
      </button>

      <button
        type="button"
        onClick={obtenerMiUbicacion}
        className={`absolute right-4 ${
          modoSeleccionMapa ? 'bottom-40' : 'bottom-10'
        } z-20 w-11 h-11 rounded-full bg-white shadow-lg border border-gray-100 flex items-center justify-center text-gray-800 hover:bg-gray-50 active:scale-95 transition-all`}
        title="Centrar en mi ubicación GPS"
      >
        <Navigation size={19} className="fill-gray-900" />
      </button>
    </div>
  );
});

export default MapaHuancayo;
