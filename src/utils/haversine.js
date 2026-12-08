// Catálogo enriquecido de puntos estratégicos de Huancayo, El Tambo y Chilca
// Se combina con Nominatim / Photon OpenStreetMap para reconocer cualquier calle o esquina
export const LUGARES_HUANCAYO = [
  // Universidades e Institutos
  { nombre: 'Universidad Continental - Puerta Principal', direccion: 'Av. San Carlos 1980', lat: -12.0475, lng: -75.1989, zona: 'San Carlos, Huancayo', categoria: 'universidad' },
  { nombre: 'UNCP - Ciudad Universitaria (Puerta 1)', direccion: 'Av. Mariscal Castilla 3909', lat: -12.0336, lng: -75.2367, zona: 'El Tambo, Huancayo', categoria: 'universidad' },
  { nombre: 'UNCP - Puerta Posgrado / Estadio', direccion: 'Av. Mariscal Castilla cdra. 40', lat: -12.0312, lng: -75.2384, zona: 'El Tambo, Huancayo', categoria: 'universidad' },
  { nombre: 'UPLA - Campus Chorrillos', direccion: 'Av. Chorrillos / Palián', lat: -12.0418, lng: -75.1942, zona: 'Huancayo', categoria: 'universidad' },
  { nombre: 'UTP - Sede Huancayo', direccion: 'Av. Ferrocarril / Prol. Julio Sumar', lat: -12.0521, lng: -75.2148, zona: 'El Tambo, Huancayo', categoria: 'universidad' },
  { nombre: 'SENATI Huancayo', direccion: 'Av. Mariscal Castilla 2650', lat: -12.0439, lng: -75.2268, zona: 'El Tambo, Huancayo', categoria: 'universidad' },

  // Centros Comerciales y Plazas
  { nombre: 'Real Plaza Huancayo', direccion: 'Av. Ferrocarril 1035', lat: -12.0669, lng: -75.2072, zona: 'Centro, Huancayo', categoria: 'comercial' },
  { nombre: 'Open Plaza Huancayo', direccion: 'Av. Ferrocarril 146', lat: -12.0589, lng: -75.2102, zona: 'El Tambo, Huancayo', categoria: 'comercial' },
  { nombre: 'Plaza Constitución (Centro)', direccion: 'Calle Real y Jr. Puno', lat: -12.0681, lng: -75.2106, zona: 'Centro, Huancayo', categoria: 'plaza' },
  { nombre: 'Parque Huamanmarca', direccion: 'Calle Real y Jr. Ica', lat: -12.0702, lng: -75.2094, zona: 'Centro, Huancayo', categoria: 'plaza' },
  { nombre: 'Parque de la Identidad Wanka', direccion: 'Jr. San Jorge, San Antonio', lat: -12.0528, lng: -75.1966, zona: 'San Carlos, Huancayo', categoria: 'plaza' },
  { nombre: 'Parque Túpac Amaru', direccion: 'Av. San Carlos y Jr. Guido', lat: -12.0604, lng: -75.2028, zona: 'San Carlos, Huancayo', categoria: 'plaza' },
  { nombre: 'Parque Bolognesi (El Tambo)', direccion: 'Jr. Parra del Riego, El Tambo', lat: -12.0542, lng: -75.2192, zona: 'El Tambo, Huancayo', categoria: 'plaza' },

  // Avenidas Estratégicas y Cruces
  { nombre: 'Av. Daniel Alcides Carrión y Calle Real', direccion: 'Cruce Mariátegui / Carrión', lat: -12.0545, lng: -75.2185, zona: 'El Tambo, Huancayo', categoria: 'avenida' },
  { nombre: 'Av. Giráldez y Calle Real', direccion: 'Paseo La Breña / Giráldez', lat: -12.0658, lng: -75.2055, zona: 'Centro, Huancayo', categoria: 'avenida' },
  { nombre: 'Av. Huancavelica y Av. 9 de Diciembre', direccion: 'Óvalo Chilca', lat: -12.0815, lng: -75.2089, zona: 'Chilca, Huancayo', categoria: 'avenida' },
  { nombre: 'Av. Ferrocarril y Av. Evitamiento', direccion: 'Cruce Evitamiento, El Tambo', lat: -12.0448, lng: -75.2211, zona: 'El Tambo, Huancayo', categoria: 'avenida' },
  { nombre: 'Óvalo Julio Sumar', direccion: 'Av. Mariscal Castilla y Julio Sumar', lat: -12.0497, lng: -75.2219, zona: 'El Tambo, Huancayo', categoria: 'avenida' },
  { nombre: 'Puente Breña (Pilcomayo)', direccion: 'Av. Mariscal Castilla / Río Mantaro', lat: -12.0574, lng: -75.2358, zona: 'Pilcomayo / El Tambo', categoria: 'avenida' },

  // Salud y Terminales
  { nombre: 'Hospital Daniel Alcides Carrión', direccion: 'Av. Daniel A. Carrión 1552', lat: -12.0598, lng: -75.2226, zona: 'Huancayo', categoria: 'salud' },
  { nombre: 'Hospital Ramiro Prialé (EsSalud)', direccion: 'Av. Independencia 296', lat: -12.0472, lng: -75.2289, zona: 'El Tambo, Huancayo', categoria: 'salud' },
  { nombre: 'Terminal Terrestre Los Andes', direccion: 'Vía Evitamiento Norte', lat: -12.0398, lng: -75.2321, zona: 'El Tambo, Huancayo', categoria: 'transporte' },
  { nombre: 'Estación del Tren Huancayo', direccion: 'Av. Ferrocarril 461, Chilca', lat: -12.0752, lng: -75.2051, zona: 'Chilca, Huancayo', categoria: 'transporte' },
  { nombre: 'Mercado Mayorista (Ex Maltería)', direccion: 'Jr. Cajamarca y Ferrocarril', lat: -12.0715, lng: -75.2063, zona: 'Huancayo', categoria: 'comercial' },
];

export function normalizarTexto(texto = '') {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

// Distancia geodésica lineal en kilómetros (Haversine)
export function calcularDistanciaHaversineKm(lat1, lon1, lat2, lon2) {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return 0;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * RF-03 Mejorado: Motor de Tarifas estilo UberX vs HuancaGo Share (Viaje Compartido)
 * - Si tenemos la distancia real por calles (OSRM), la usa directamente.
 * - Si aún está cargando OSRM, estima distancia vial urbana (Haversine * 1.28).
 * - Calcula tanto el costo de un Taxi Privado como el asiento compartido (~45-55% más económico).
 */
export function calcularTarifaHuancaGo(
  lat1,
  lon1,
  lat2,
  lon2,
  distanciaVialKm = null,
  asientos = 1,
  duracionVialMin = null
) {
  const linealKm = calcularDistanciaHaversineKm(lat1, lon1, lat2, lon2);
  const kmEfectivos = distanciaVialKm && distanciaVialKm > 0 ? distanciaVialKm : linealKm * 1.28;

  // Taxi individual en Huancayo (referencia UberX / Taxi privado)
  const tarifaPrivadaRaw = Math.max(5.0, 3.2 + kmEfectivos * 1.35);
  const tarifaPrivada = Number((Math.round(tarifaPrivadaRaw * 2) / 2).toFixed(2));

  // Asiento compartido HuancaGo Share (dividiendo gastos de ruta entre pasajeros)
  const baseCompartida = 1.4;
  const costoKmCompartido = 0.58;
  const unitarioRaw = Math.max(2.0, baseCompartida + kmEfectivos * costoKmCompartido);
  // Redondeo amigable a 0.10 soles (ej. S/ 2.80, S/ 3.50)
  const tarifaUnitaria = Number((Math.round(unitarioRaw * 10) / 10).toFixed(2));

  // Descuento grupal adicional si reserva 2 o más asientos juntos (5% off)
  const factorGrupo = asientos >= 2 ? 0.95 : 1.0;
  const totalCompartido = Number((tarifaUnitaria * asientos * factorGrupo).toFixed(2));

  const minutosEstimados =
    duracionVialMin && duracionVialMin > 0
      ? Math.max(3, Math.round(duracionVialMin))
      : Math.max(4, Math.round(kmEfectivos * 2.9 + 2));

  const ahorroSoles = Math.max(0.5, Number((tarifaPrivada - tarifaUnitaria).toFixed(2)));
  const ahorroPorcentaje = Math.min(
    65,
    Math.max(25, Math.round(((tarifaPrivada - tarifaUnitaria) / tarifaPrivada) * 100))
  );

  return {
    distanciaKm: Number(kmEfectivos.toFixed(1)),
    minutos: minutosEstimados,
    tarifa: tarifaUnitaria, // Tarifa por 1 asiento (retrocompatible)
    tarifaUnitaria,
    totalCompartido,
    tarifaPrivada,
    ahorroSoles,
    ahorroPorcentaje,
  };
}

/**
 * Evalúa si un viaje publicado por un conductor le sirve al pasajero en modo Carpooling:
 * Verifica cercanía de recogida, cercanía de destino o si pasa en la misma dirección.
 */
export function evaluarCompatibilidadRuta(viaje, origenPasajero, destinoPasajero) {
  if (!viaje || !origenPasajero || !destinoPasajero) {
    return { compatible: true, distanciaRecogidaM: 180, etiquetaMatch: 'En tu ruta' };
  }

  const distOrigenKm = calcularDistanciaHaversineKm(
    origenPasajero.lat,
    origenPasajero.lng,
    Number(viaje.origen_lat),
    Number(viaje.origen_lng)
  );

  const distDestinoKm = calcularDistanciaHaversineKm(
    destinoPasajero.lat,
    destinoPasajero.lng,
    Number(viaje.destino_lat),
    Number(viaje.destino_lng)
  );

  const mismoNombreDestino =
    normalizarTexto(viaje.destino_nombre).includes(normalizarTexto(destinoPasajero.nombre).slice(0, 10)) ||
    normalizarTexto(destinoPasajero.nombre).includes(normalizarTexto(viaje.destino_nombre).slice(0, 10));

  const distanciaRecogidaM = Math.max(40, Math.round(Math.min(distOrigenKm, 0.85) * 1000));

  if (distDestinoKm <= 1.2 || mismoNombreDestino) {
    return {
      compatible: true,
      exacto: distDestinoKm <= 0.6 || mismoNombreDestino,
      distanciaRecogidaM,
      etiquetaMatch: distOrigenKm <= 0.8 ? 'Pasa por tu avenida' : 'Mismo destino',
    };
  }

  if (distDestinoKm <= 3.0) {
    return {
      compatible: true,
      exacto: false,
      distanciaRecogidaM,
      etiquetaMatch: 'Ruta cercana compatible',
    };
  }

  return {
    compatible: false,
    exacto: false,
    distanciaRecogidaM,
    etiquetaMatch: 'Otra zona',
  };
}
