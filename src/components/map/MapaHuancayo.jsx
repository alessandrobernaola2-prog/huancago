import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Circle,
  Popup,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import { Navigation, Check, X, Loader2, Route, Layers, Crosshair } from 'lucide-react';
import {
  obtenerRutaPorCalles,
  geocodificarInverso,
  aproximarLugarInstantaneo,
} from '../../services/routingService';
import {
  iniciarVigilanciaGps,
  calcularRumboGrados,
} from '../../services/gpsTrackingService';

const ARRAY_VACIO = [];
const cacheIconos = new Map();

// Punto Azul GPS en Tiempo Real del Usuario (acelerado por GPU)
const iconoMiGpsVivo = L.divIcon({
  className: 'uber-user-gps-marker',
  html: `<div style="position:relative; display:flex; align-items:center; justify-content:center; width:34px; height:34px;">
           <div class="gps-live-halo" style="position:absolute; width:22px; height:22px; background:rgba(37,99,235,0.38); border-radius:9999px;"></div>
           <div style="position:relative; width:15px; height:15px; background:#2563EB; border:3px solid #FFFFFF; border-radius:9999px; box-shadow:0 2px 8px rgba(37,99,235,0.55);"></div>
         </div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});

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

function obtenerIconoAuto(etiqueta = '3 libres', destacado = false, rumboGrados = 0) {
  // Redondear rumbo cada 10 grados para reutilizar íconos cacheados con máxima fluidez
  const rumboBucket = Math.round(((rumboGrados % 360) + 360) % 360 / 10) * 10;
  const key = `auto-${etiqueta}-${destacado ? '1' : '0'}-${rumboBucket}`;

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
                 <div style="width:34px; height:34px; background:#0F172A; border:2.5px solid ${
                   destacado ? '#00C853' : '#FFFFFF'
                 }; border-radius:9999px; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 10px rgba(15,23,42,0.35);">
                   <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style="transform:rotate(${rumboBucket}deg); transition:transform 0.35s ease-out;">
                     <path d="M12 3L18.5 19.5L12 16L5.5 19.5L12 3Z" fill="#00C853" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"/>
                   </svg>
                 </div>
               </div>`,
        iconSize: [56, 52],
        iconAnchor: [28, 34],
      })
    );
  }
  return cacheIconos.get(key);
}

/**
 * Marcador con interpolación lineal/cúbica a 60 FPS mediante requestAnimationFrame.
 * Evita saltos bruscos cuando llegan nuevas coordenadas GPS cada 1-3 segundos.
 */
function MarcadorFluido60Fps({
  posicion,
  icono,
  duracionMs = 1050,
  zIndexOffset = 0,
  children = null,
}) {
  const markerRef = useRef(null);
  const [posMontaje] = useState(() => posicion);
  const posActualRef = useRef(posicion);
  const animFrameRef = useRef(null);

  useEffect(() => {
    if (!posicion || posicion.length < 2 || !markerRef.current) return;

    const [destLat, destLng] = posicion;
    const [origLat, origLng] = posActualRef.current || posicion;

    const deltaLat = destLat - origLat;
    const deltaLng = destLng - origLng;

    // Si la diferencia es mínima o excesivamente lejana (> 15 km), actualizar directo
    if (
      (Math.abs(deltaLat) < 0.000005 && Math.abs(deltaLng) < 0.000005) ||
      Math.abs(deltaLat) > 0.15 ||
      Math.abs(deltaLng) > 0.15
    ) {
      posActualRef.current = [destLat, destLng];
      markerRef.current.setLatLng([destLat, destLng]);
      return;
    }

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
    }

    const inicio = performance.now();

    const animarPaso = (ahora) => {
      const transcurrido = ahora - inicio;
      const t = Math.min(1, transcurrido / duracionMs);
      // Curva suave cubic ease-out para frenado natural
      const ease = 1 - Math.pow(1 - t, 3);

      const latInterp = origLat + deltaLat * ease;
      const lngInterp = origLng + deltaLng * ease;

      posActualRef.current = [latInterp, lngInterp];
      if (markerRef.current) {
        markerRef.current.setLatLng([latInterp, lngInterp]);
      }

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(animarPaso);
      }
    };

    animFrameRef.current = requestAnimationFrame(animarPaso);

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [posicion, duracionMs]);

  if (!posMontaje) return null;

  return (
    <Marker
      ref={markerRef}
      position={posMontaje}
      icon={icono}
      zIndexOffset={zIndexOffset}
    >
      {children}
    </Marker>
  );
}

function ControladorCamara({
  clavePuntos,
  coordenadasRuta,
  origenLat,
  origenLng,
  tieneDestino,
  centroManual,
  modoSeleccionMapa,
  seguirPosicionViva,
  camaraBloqueadaEnAuto,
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
        paddingTopLeft: [40, 75],
        paddingBottomRight: [40, 65],
        maxZoom: 16,
        animate: true,
        duration: 0.45,
      });
    } else if (!tieneDestino && origenLat && origenLng) {
      map.setView([origenLat, origenLng], 15, { animate: false });
    }
  }, [clavePuntos, coordenadasRuta, origenLat, origenLng, tieneDestino, modoSeleccionMapa, map]);

  // Seguimiento suave del vehículo en vivo cuando el usuario mantiene la cámara anclada
  useEffect(() => {
    if (
      !modoSeleccionMapa &&
      camaraBloqueadaEnAuto &&
      seguirPosicionViva &&
      seguirPosicionViva.length === 2
    ) {
      map.panTo(seguirPosicionViva, { animate: true, duration: 0.85 });
    }
  }, [seguirPosicionViva, camaraBloqueadaEnAuto, modoSeleccionMapa, map]);

  useEffect(() => {
    if (centroManual) {
      map.flyTo(centroManual.coords, centroManual.zoom || 16, { duration: 0.65 });
    }
  }, [centroManual, map]);

  return null;
}

function DetectorInteraccionMapa({
  activoPinCentral,
  onCentroCambiado,
  permitirClickMapa,
  onClickMapa,
  onUsuarioArrastroMapa,
}) {
  const map = useMapEvents({
    dragstart: () => {
      if (onUsuarioArrastroMapa) onUsuarioArrastroMapa();
    },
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
  rumboAutoVivo = null,
  etiquetaAutoVivo = 'En ruta',
  seguirAutoVivo = false,
  mostrarMiGps = true,
  onGpsUsuarioDetectado = null,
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

  // Estado GPS en tiempo real del propio dispositivo
  const [miGps, setMiGps] = useState(null);
  const [camaraSiguiendoAuto, setCamaraSiguiendoAuto] = useState(seguirAutoVivo);

  // Calcular rumbo automático del auto en vivo si no viene explícito
  const prevAutoVivoRef = useRef(null);
  const [rumboCalculadoInterno, setRumboCalculadoInterno] = useState(0);

  useEffect(() => {
    if (!posicionAutoVivo || posicionAutoVivo.length < 2) return;
    if (prevAutoVivoRef.current) {
      const nuevoRumbo = calcularRumboGrados(
        prevAutoVivoRef.current[0],
        prevAutoVivoRef.current[1],
        posicionAutoVivo[0],
        posicionAutoVivo[1]
      );
      if (nuevoRumbo !== null) {
        setRumboCalculadoInterno(nuevoRumbo);
      }
    }
    prevAutoVivoRef.current = posicionAutoVivo;
  }, [posicionAutoVivo]);

  const [lugarPinCentral, setLugarPinCentral] = useState(null);
  const [resolviendoCalle, setResolviendoCalle] = useState(false);

  const onRutaRef = useRef(onRutaCalculada);
  const onPuntoClickRef = useRef(onPuntoClickMapa);
  const onGpsDetectadoRef = useRef(onGpsUsuarioDetectado);
  const ultimaClaveCalculadaRef = useRef('');
  const debouncePinTimerRef = useRef(null);
  const abortInversoRef = useRef(null);

  useEffect(() => {
    onRutaRef.current = onRutaCalculada;
    onPuntoClickRef.current = onPuntoClickMapa;
    onGpsDetectadoRef.current = onGpsUsuarioDetectado;
  });

  // Suscripción continua al GPS real del dispositivo
  useEffect(() => {
    if (!mostrarMiGps) return;

    const detener = iniciarVigilanciaGps({
      onPosicion: (lectura) => {
        setMiGps(lectura);
        if (onGpsDetectadoRef.current) {
          onGpsDetectadoRef.current(lectura);
        }
      },
    });

    return () => detener();
  }, [mostrarMiGps]);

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
    }, 300);
  }, []);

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

  const centrarEnMiUbicacionReal = useCallback(() => {
    if (miGps?.lat && miGps?.lng) {
      setCentroManual({ coords: [miGps.lat, miGps.lng], zoom: 16, ts: Date.now() });
      if (modoSeleccionMapa) {
        manejarCambioCentroMapa(miGps.lat, miGps.lng);
      }
      return;
    }

    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const lectura = {
          lat: latitude,
          lng: longitude,
          precision: Math.round(accuracy || 20),
          rumbo: 0,
          velocidadKmh: 0,
        };
        setMiGps(lectura);
        setCentroManual({ coords: [latitude, longitude], zoom: 16, ts: Date.now() });
        if (modoSeleccionMapa) {
          manejarCambioCentroMapa(latitude, longitude);
        }
      },
      () => {
        setCentroManual({ coords: [origen.lat, origen.lng], zoom: 15, ts: Date.now() });
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 5000 }
    );
  }, [miGps, modoSeleccionMapa, manejarCambioCentroMapa, origen.lat, origen.lng]);

  const rumboFinalAutoVivo =
    typeof rumboAutoVivo === 'number' ? rumboAutoVivo : rumboCalculadoInterno;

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
            updateWhenIdle={false}
            keepBuffer={3}
            attribution="&copy; OpenStreetMap"
          />
        ) : (
          <TileLayer
            key="esri-satelite"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            maxZoom={18}
            updateWhenIdle={false}
            keepBuffer={3}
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
          seguirPosicionViva={posicionAutoVivo}
          camaraBloqueadaEnAuto={seguirAutoVivo && camaraSiguiendoAuto}
        />

        <DetectorInteraccionMapa
          activoPinCentral={Boolean(modoSeleccionMapa)}
          onCentroCambiado={manejarCambioCentroMapa}
          permitirClickMapa={permitirClickMapa}
          onClickMapa={manejarClickDirectoMapa}
          onUsuarioArrastroMapa={() => {
            if (camaraSiguiendoAuto) setCamaraSiguiendoAuto(false);
          }}
        />

        {/* Ruta principal por calles en Canvas */}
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

        {/* Punto Azul GPS en Tiempo Real del Dispositivo Actual */}
        {mostrarMiGps && miGps?.lat && miGps?.lng && (
          <>
            {miGps.precision <= 120 && (
              <Circle
                center={[miGps.lat, miGps.lng]}
                radius={Math.max(12, miGps.precision)}
                pathOptions={{
                  color: '#3B82F6',
                  weight: 1,
                  opacity: 0.35,
                  fillColor: '#3B82F6',
                  fillOpacity: 0.1,
                }}
              />
            )}
            <MarcadorFluido60Fps
              posicion={[miGps.lat, miGps.lng]}
              icono={iconoMiGpsVivo}
              duracionMs={800}
              zIndexOffset={900}
            >
              <Popup>
                <div className="text-xs font-bold">
                  Tu ubicación GPS en vivo <br />
                  <span className="font-normal text-gray-500">
                    Precisión aprox. ±{miGps.precision} m
                  </span>
                </div>
              </Popup>
            </MarcadorFluido60Fps>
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

        {/* Flota de vehículos compartidos deslizándose suavemente a 60 FPS */}
        {!modoSeleccionMapa &&
          vehiculosCercanos.map((v) =>
            v.auto_lat_actual && v.auto_lng_actual ? (
              <MarcadorFluido60Fps
                key={v.id}
                posicion={[Number(v.auto_lat_actual), Number(v.auto_lng_actual)]}
                icono={obtenerIconoAuto(
                  `${v.asientos_disponibles} libres`,
                  v.destacado,
                  v.rumbo || 0
                )}
                duracionMs={1150}
                zIndexOffset={v.destacado ? 800 : 500}
              />
            ) : null
          )}

        {/* Vehículo principal en seguimiento en tiempo real a 60 FPS */}
        {posicionAutoVivo && (
          <MarcadorFluido60Fps
            posicion={posicionAutoVivo}
            icono={obtenerIconoAuto(etiquetaAutoVivo, true, rumboFinalAutoVivo)}
            duracionMs={1100}
            zIndexOffset={1000}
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

      {/* Botón estilo Uber/Waze para re-anclar la cámara al vehículo cuando el usuario movió el mapa */}
      {seguirAutoVivo && posicionAutoVivo && !camaraSiguiendoAuto && !modoSeleccionMapa && (
        <button
          type="button"
          onClick={() => setCamaraSiguiendoAuto(true)}
          className="absolute left-4 bottom-10 z-20 bg-[#0F172A] text-white px-3.5 py-2.5 rounded-full shadow-lg flex items-center gap-2 text-xs font-extrabold active:scale-95 transition-transform"
        >
          <Crosshair size={15} className="text-brand-green" />
          <span>Seguir vehículo</span>
        </button>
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
              <span>Confirmar esta ubicación</span>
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
        onClick={centrarEnMiUbicacionReal}
        className={`absolute right-4 ${
          modoSeleccionMapa ? 'bottom-40' : 'bottom-10'
        } z-20 w-11 h-11 rounded-full bg-white shadow-lg border border-gray-100 flex items-center justify-center ${
          miGps ? 'text-blue-600' : 'text-gray-800'
        } hover:bg-gray-50 active:scale-95 transition-all`}
        title="Centrar en mi ubicación GPS en vivo"
      >
        <Navigation
          size={19}
          className={miGps ? 'fill-blue-600 text-blue-600' : 'fill-gray-900'}
        />
      </button>
    </div>
  );
});

export default MapaHuancayo;
