import { supabase } from './supabaseClient';
import { calcularDistanciaHaversineKm } from '../utils/haversine';

/**
 * Calcula el ángulo de rumbo (bearing en grados 0° - 360°) entre dos coordenadas GPS
 * para rotar suavemente el vehículo en la dirección real de la calle.
 */
export function calcularRumboGrados(lat1, lng1, lat2, lng2) {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return 0;
  const distKm = calcularDistanciaHaversineKm(lat1, lng1, lat2, lng2);
  if (distKm < 0.003) return null; // Menos de 3 metros: mantener rumbo anterior

  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;

  const φ1 = toRad(lat1);
  const φ2 = toRad(lat2);
  const Δλ = toRad(lng2 - lng1);

  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) -
    Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

  const θ = Math.atan2(y, x);
  return (toDeg(θ) + 360) % 360;
}

/**
 * Inicia seguimiento GPS continuo del dispositivo con fallback automático:
 * - Intenta primero alta precisión (GPS satelital / móvil).
 * - Si el navegador de escritorio agota tiempo (code === 3 TIMEOUT) en interiores,
 *   conmuta automáticamente a posicionamiento híbrido Wi-Fi/Red para nunca fallar.
 */
export function iniciarVigilanciaGps({ onPosicion, onError } = {}) {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    if (onError) onError('Tu navegador no soporta geolocalización en tiempo real.');
    return () => {};
  }

  let watchId = null;
  let activo = true;
  let usandoAltaPrecision = true;
  let ultimaPos = null;
  let ultimoRumbo = 0;

  const manejarExito = (pos) => {
    if (!activo) return;
    const { latitude, longitude, accuracy, heading, speed } = pos.coords;

    // Filtrar micro-ruido estático (< 2.5 m) cuando la precisión es baja para evitar temblores
    if (ultimaPos) {
      const saltoMetros =
        calcularDistanciaHaversineKm(
          ultimaPos.lat,
          ultimaPos.lng,
          latitude,
          longitude
        ) * 1000;

      if (saltoMetros < 2.2 && accuracy > 25) {
        return;
      }

      const rumboCalculado =
        typeof heading === 'number' && !Number.isNaN(heading) && speed > 0.5
          ? heading
          : calcularRumboGrados(ultimaPos.lat, ultimaPos.lng, latitude, longitude);

      if (rumboCalculado !== null) {
        ultimoRumbo = rumboCalculado;
      }
    } else if (typeof heading === 'number' && !Number.isNaN(heading)) {
      ultimoRumbo = heading;
    }

    const lecturaLimpia = {
      lat: latitude,
      lng: longitude,
      precision: Math.round(accuracy || 15),
      rumbo: ultimoRumbo,
      velocidadKmh:
        typeof speed === 'number' && !Number.isNaN(speed) && speed > 0
          ? Math.round(speed * 3.6)
          : 0,
      ts: Date.now(),
    };

    ultimaPos = lecturaLimpia;
    if (onPosicion) onPosicion(lecturaLimpia);
  };

  const suscribirWatch = (altaPrecision) => {
    if (!activo) return;
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
    }

    watchId = navigator.geolocation.watchPosition(
      manejarExito,
      (err) => {
        if (!activo) return;
        // Si falla por TIMEOUT en alta precisión (común en laptops/PC bajo techo), pasar a modo híbrido
        if (altaPrecision && (err.code === 3 || err.code === 2)) {
          usandoAltaPrecision = false;
          suscribirWatch(false);
          return;
        }
        if (err.code === 1 && onError) {
          onError(
            'Permiso de ubicación denegado. Activa el acceso al GPS en tu navegador.'
          );
        } else if (onError) {
          onError('Obteniendo señal de ubicación...');
        }
      },
      {
        enableHighAccuracy: altaPrecision,
        maximumAge: altaPrecision ? 1500 : 5000,
        timeout: altaPrecision ? 9000 : 15000,
      }
    );
  };

  suscribirWatch(usandoAltaPrecision);

  return () => {
    activo = false;
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
    }
  };
}

/**
 * Emisor de telemetría en vivo para el Conductor:
 * 1. Envía lat/lng/rumbo/velocidad por Supabase Realtime Broadcast (< 50 ms de latencia)
 *    tanto al canal exclusivo del viaje como al canal de flota del mapa.
 * 2. Persiste en public.viajes (auto_lat_actual, auto_lng_actual) cada 3.5 segundos
 *    para que pasajeros que recién abren la app vean la posición exacta al instante.
 */
export function crearEmisorGpsConductor(viajeId, conductorId) {
  if (!viajeId) return { emitir: () => {}, cerrar: () => {} };

  const canalViaje = supabase.channel(`tracking-viaje-${viajeId}`, {
    config: { broadcast: { self: false, ack: false } },
  });
  const canalFlota = supabase.channel('flota-huancayo-vivo', {
    config: { broadcast: { self: false, ack: false } },
  });

  let suscritoViaje = false;
  let suscritoFlota = false;
  let ultimaEscrituraBD = 0;
  let ultimaPosBD = null;

  canalViaje.subscribe((status) => {
    suscritoViaje = status === 'SUBSCRIBED';
  });
  canalFlota.subscribe((status) => {
    suscritoFlota = status === 'SUBSCRIBED';
  });

  const emitir = (lectura) => {
    if (!lectura?.lat || !lectura?.lng) return;

    const payload = {
      viaje_id: viajeId,
      conductor_id: conductorId,
      lat: lectura.lat,
      lng: lectura.lng,
      rumbo: lectura.rumbo || 0,
      velocidadKmh: lectura.velocidadKmh || 0,
      precision: lectura.precision || 15,
      ts: Date.now(),
    };

    if (suscritoViaje) {
      canalViaje.send({
        type: 'broadcast',
        event: 'gps-conductor',
        payload,
      });
    }

    if (suscritoFlota) {
      canalFlota.send({
        type: 'broadcast',
        event: 'gps-auto',
        payload,
      });
    }

    // Persistir en PostgreSQL cada 3.5 s o si avanzó más de 10 metros
    const ahora = Date.now();
    const distDesdeUltimaBD = ultimaPosBD
      ? calcularDistanciaHaversineKm(
          ultimaPosBD.lat,
          ultimaPosBD.lng,
          lectura.lat,
          lectura.lng
        ) * 1000
      : 999;

    if (ahora - ultimaEscrituraBD >= 3500 && distDesdeUltimaBD >= 4) {
      ultimaEscrituraBD = ahora;
      ultimaPosBD = { lat: lectura.lat, lng: lectura.lng };
      supabase
        .from('viajes')
        .update({
          auto_lat_actual: lectura.lat,
          auto_lng_actual: lectura.lng,
        })
        .eq('id', viajeId)
        .then(() => {});
    }
  };

  const cerrar = () => {
    supabase.removeChannel(canalViaje);
    supabase.removeChannel(canalFlota);
  };

  return { emitir, cerrar };
}
