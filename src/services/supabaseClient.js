import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || 'https://gsbkzbywzyiwsgcyfhxb.supabase.co';
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_J8ZvAyB0Qu1sjxOBZ_69Xg_vBQLVEE8';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

/**
 * Obtiene el UUID de Supabase Auth desde la sesión en memoria (0 ms, sin petición de red bloqueante).
 */
export async function obtenerUidSesionRapida() {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.user?.id || null;
  } catch {
    return null;
  }
}

/**
 * Envuelve cualquier llamada a Supabase o red con un tiempo máximo estricto
 * para que la interfaz jamás se quede colgada esperando respuesta.
 */
export async function conTimeout(promesa, ms = 2200) {
  let timer;
  const limite = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Tiempo de espera agotado')), ms);
  });

  try {
    return await Promise.race([promesa, limite]);
  } finally {
    clearTimeout(timer);
  }
}
