import {
  LUGARES_HUANCAYO,
  normalizarTexto,
  calcularDistanciaHaversineKm,
} from '../utils/haversine';

// Caché en memoria con límite para evitar consumo excesivo de RAM
const cacheRutas = new Map();
const cacheDirecciones = new Map();
const cacheInverso = new Map();
const peticionesRutaEnCurso = new Map();

const HUANCAYO_BOUNDS = {
  minLat: -12.18,
  maxLat: -11.94,
  minLng: -75.32,
  maxLng: -75.12,
  viewbox: '-75.32,-11.94,-75.12,-12.18',
};

export function estaDentroDeHuancayo(lat, lng) {
  return (
    lat >= HUANCAYO_BOUNDS.minLat &&
    lat <= HUANCAYO_BOUNDS.maxLat &&
    lng >= HUANCAYO_BOUNDS.minLng &&
    lng <= HUANCAYO_BOUNDS.maxLng
  );
}

async function fetchConTimeout(url, opciones = {}, ms = 2800) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, {
      ...opciones,
      signal: opciones.signal || controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Devuelve al instante (0 ms) una aproximación legible en Huancayo antes de consultar la red,
 * evitando que los clics en el mapa congelen la pantalla.
 */
export function aproximarLugarInstantaneo(lat, lng) {
  let masCercano = LUGARES_HUANCAYO[0];
  let menorDist = Infinity;
  for (const l of LUGARES_HUANCAYO) {
    const d = calcularDistanciaHaversineKm(lat, lng, l.lat, l.lng);
    if (d < menorDist) {
      menorDist = d;
      masCercano = l;
    }
  }

  if (menorDist < 0.12) {
    return {
      nombre: masCercano.nombre,
      direccion: masCercano.direccion || masCercano.zona,
      zona: masCercano.zona,
      lat,
      lng,
    };
  }

  if (menorDist < 0.45) {
    return {
      nombre: `Cerca de ${masCercano.nombre}`,
      direccion: masCercano.zona,
      zona: masCercano.zona,
      lat,
      lng,
    };
  }

  return {
    nombre: `Punto elegido (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    direccion: 'Huancayo, Junín',
    zona: 'Huancayo, Junín',
    lat,
    lng,
  };
}

/**
 * Obtiene la ruta real calle por calle usando OSRM deduplicando peticiones simultáneas.
 */
export async function obtenerRutaPorCalles(puntos = []) {
  const puntosValidos = puntos.filter(
    (p) => p && typeof p.lat === 'number' && typeof p.lng === 'number'
  );

  if (puntosValidos.length < 2) return null;

  const cacheKey = puntosValidos
    .map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`)
    .join(';');

  if (cacheRutas.has(cacheKey)) {
    return cacheRutas.get(cacheKey);
  }

  if (peticionesRutaEnCurso.has(cacheKey)) {
    return peticionesRutaEnCurso.get(cacheKey);
  }

  const promesa = (async () => {
    const coordsOsrm = puntosValidos
      .map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`)
      .join(';');

    const url = `https://router.project-osrm.org/route/v1/driving/${coordsOsrm}?overview=simplified&geometries=geojson&steps=true`;

    try {
      const resp = await fetchConTimeout(url, {}, 3500);
      if (!resp.ok) throw new Error('OSRM no disponible');
      const json = await resp.json();

      if (!json.routes || json.routes.length === 0) {
        throw new Error('Sin ruta encontrada');
      }

      const rutaPrincipal = json.routes[0];
      const coordenadas = rutaPrincipal.geometry.coordinates.map(([lng, lat]) => [
        lat,
        lng,
      ]);

      const callesSet = new Set();
      (rutaPrincipal.legs || []).forEach((leg) => {
        if (leg.summary) {
          leg.summary
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .forEach((c) => callesSet.add(c));
        }
        (leg.steps || []).forEach((step) => {
          if (step.name && step.name.length > 2 && step.distance > 180) {
            callesSet.add(step.name);
          }
        });
      });

      const listaCalles = Array.from(callesSet).slice(0, 3);
      const resumenCalles =
        listaCalles.length > 0
          ? `Vía ${listaCalles.join(' → ')}`
          : 'Ruta óptima por calles principales';

      const distanciaKm = Number((rutaPrincipal.distance / 1000).toFixed(1));
      const duracionMin = Math.max(
        3,
        Math.round((rutaPrincipal.duration / 60) * 1.25)
      );

      const resultado = {
        coordenadas,
        distanciaKm,
        duracionMin,
        resumenCalles,
        esRutaReal: true,
      };

      if (cacheRutas.size > 60) cacheRutas.clear();
      cacheRutas.set(cacheKey, resultado);
      return resultado;
    } catch {
      let totalKm = 0;
      for (let i = 0; i < puntosValidos.length - 1; i++) {
        totalKm +=
          calcularDistanciaHaversineKm(
            puntosValidos[i].lat,
            puntosValidos[i].lng,
            puntosValidos[i + 1].lat,
            puntosValidos[i + 1].lng
          ) * 1.28;
      }

      return {
        coordenadas: puntosValidos.map((p) => [p.lat, p.lng]),
        distanciaKm: Number(totalKm.toFixed(1)),
        duracionMin: Math.max(4, Math.round(totalKm * 2.9 + 2)),
        resumenCalles: 'Ruta directa estimada',
        esRutaReal: false,
      };
    } finally {
      peticionesRutaEnCurso.delete(cacheKey);
    }
  })();

  peticionesRutaEnCurso.set(cacheKey, promesa);
  return promesa;
}

function formatearResultadoNominatim(item) {
  const addr = item.address || {};
  const via =
    addr.road ||
    addr.pedestrian ||
    addr.avenue ||
    addr.street ||
    addr.Path ||
    '';
  const numero = addr.house_number ? ` ${addr.house_number}` : '';
  const poi =
    item.name && item.name !== via
      ? item.name
      : via
      ? `${via}${numero}`
      : (item.display_name || '').split(',')[0];

  const distrito =
    addr.suburb ||
    addr.neighbourhood ||
    addr.city_district ||
    addr.town ||
    addr.city ||
    'Huancayo';

  const secundaria =
    via && poi !== `${via}${numero}`
      ? `${via}${numero}, ${distrito}`
      : `${distrito}, Junín`;

  return {
    id: `osm-${item.place_id}`,
    nombre: poi,
    direccion: secundaria,
    zona: `${distrito}, Huancayo`,
    lat: parseFloat(item.lat),
    lng: parseFloat(item.lon),
    categoria:
      item.type === 'university' || item.type === 'college'
        ? 'universidad'
        : 'calle',
    fuente: 'osm',
  };
}

/**
 * Buscador híbrido rápido con timeout corto para que nunca bloquee al escribir.
 */
export async function buscarDireccionesHuancayo(textoBusqueda = '', signalExterno = null) {
  const limpio = normalizarTexto(textoBusqueda);

  if (!limpio) {
    return LUGARES_HUANCAYO.slice(0, 10);
  }

  const coincidenciasLocales = LUGARES_HUANCAYO.filter((lugar) => {
    const base = normalizarTexto(
      `${lugar.nombre} ${lugar.direccion || ''} ${lugar.zona || ''}`
    );
    return limpio.split(/\s+/).every((palabra) => base.includes(palabra));
  });

  if (limpio.length < 3) {
    return coincidenciasLocales.length > 0
      ? coincidenciasLocales
      : LUGARES_HUANCAYO.slice(0, 6);
  }

  if (cacheDirecciones.has(limpio)) {
    return cacheDirecciones.get(limpio);
  }

  try {
    const queryConCiudad = limpio.includes('huancayo')
      ? textoBusqueda.trim()
      : `${textoBusqueda.trim()}, Huancayo, Perú`;

    const urlNominatim = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=pe&viewbox=${HUANCAYO_BOUNDS.viewbox}&bounded=1&accept-language=es&q=${encodeURIComponent(
      queryConCiudad
    )}`;

    const resp = await fetchConTimeout(
      urlNominatim,
      { headers: { Accept: 'application/json' }, signal: signalExterno },
      2400
    );

    let remotos = [];
    if (resp.ok) {
      const data = await resp.json();
      remotos = (data || []).map(formatearResultadoNominatim);
    }

    const combinados = [...coincidenciasLocales];
    for (const r of remotos) {
      const yaExiste = combinados.some(
        (c) =>
          normalizarTexto(c.nombre) === normalizarTexto(r.nombre) ||
          calcularDistanciaHaversineKm(c.lat, c.lng, r.lat, r.lng) < 0.06
      );
      if (!yaExiste) {
        combinados.push(r);
      }
    }

    if (cacheDirecciones.size > 80) cacheDirecciones.clear();
    cacheDirecciones.set(limpio, combinados);
    return combinados;
  } catch {
    return coincidenciasLocales;
  }
}

/**
 * Geocodificación inversa con caché por cuadrícula y timeout de 2s.
 */
export async function geocodificarInverso(lat, lng, signalExterno = null) {
  const gridKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  if (cacheInverso.has(gridKey)) {
    return cacheInverso.get(gridKey);
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=es`;
    const resp = await fetchConTimeout(
      url,
      { headers: { Accept: 'application/json' }, signal: signalExterno },
      2000
    );

    if (resp.ok) {
      const data = await resp.json();
      if (data && (data.address || data.display_name)) {
        const formateado = {
          ...formatearResultadoNominatim({ ...data, lat, lon: lng }),
          lat,
          lng,
        };
        if (cacheInverso.size > 80) cacheInverso.clear();
        cacheInverso.set(gridKey, formateado);
        return formateado;
      }
    }
  } catch {
    // Fallback local inmediato
  }

  return aproximarLugarInstantaneo(lat, lng);
}
