import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

export const REGEX_CORREO_INSTITUCIONAL =
  /^[a-zA-Z0-9._%+-]+@(continental\.edu\.pe|uncp\.edu\.pe)$/i;

/**
 * Valida si el usuario autenticado ya completó todos los campos obligatorios
 * en public.perfiles (y public.vehiculos + documentos si actúa como conductor).
 */
export function verificarPerfilCompleto(perfil, rolEvaluar = 'pasajero') {
  if (!perfil || !perfil.id) return false;

  const tieneDatosPersonales =
    Boolean(perfil.nombres?.trim()) &&
    Boolean(perfil.apellidos?.trim()) &&
    /^\d{8}$/.test(String(perfil.dni || '').trim()) &&
    /^\d{9}$/.test(String(perfil.telefono || '').trim());

  if (!tieneDatosPersonales) return false;

  if (rolEvaluar === 'admin') return true;

  if (rolEvaluar === 'conductor') {
    const auto = perfil.vehiculoObj;
    const tieneVehiculo =
      Boolean(auto?.marca_modelo?.trim()) &&
      Boolean(auto?.placa?.trim()) &&
      Number(auto?.capacidad_total) >= 1;

    const docs = perfil.docs_verificados || {};
    const tieneDocumentos =
      Boolean(perfil.doc_dni_url || docs.dni) &&
      Boolean(perfil.doc_licencia_url || docs.licencia) &&
      Boolean(perfil.doc_soat_url || docs.soat) &&
      Boolean(perfil.doc_auto_url || docs.fotoAuto);

    return tieneVehiculo && tieneDocumentos;
  }

  // Validación estricta para Pasajero Universitario
  const correoValido = REGEX_CORREO_INSTITUCIONAL.test(String(perfil.correo || '').trim());
  const tieneDatosAcademicos =
    Boolean(perfil.universidad?.trim()) &&
    Boolean(perfil.codigo_estudiante?.trim());

  return correoValido && tieneDatosAcademicos;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de <AuthProvider>');
  }
  return ctx;
}
