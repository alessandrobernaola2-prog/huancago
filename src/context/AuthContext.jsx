import React, { useState, useEffect, useCallback } from 'react';
import { supabase, conTimeout } from '../services/supabaseClient';
import { AuthContext, verificarPerfilCompleto } from './authStore';

const STORAGE_ROLE_KEY = 'huancago_rol_elegido';

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(null);
  const [authUser, setAuthUser] = useState(null);
  const [usuario, setUsuario] = useState(null);
  const [rolActivo, setRolActivo] = useState(
    () => localStorage.getItem(STORAGE_ROLE_KEY) || 'pasajero'
  );
  const [porcentajeComision, setPorcentajeComision] = useState(10.0);
  const [retiroMinimo, setRetiroMinimo] = useState(10.0);
  const [cargandoAuth, setCargandoAuth] = useState(true);

  const cargarConfiguracionPlataforma = useCallback(async () => {
    try {
      const { data } = await conTimeout(
        supabase.from('configuracion').select('*').eq('id', 1).maybeSingle(),
        3000
      );
      if (data?.porcentaje_comision != null) {
        setPorcentajeComision(Number(data.porcentaje_comision));
      }
      if (data?.retiro_minimo != null) {
        setRetiroMinimo(Number(data.retiro_minimo));
      }
    } catch {
      // Mantiene valor por defecto 10.00% si la tabla aún no fue migrada
    }
  }, []);

  const cargarPerfilUsuario = useCallback(async (userObj) => {
    if (!userObj?.id) {
      setUsuario(null);
      return null;
    }

    try {
      const [perfilRes, autoRes] = await Promise.all([
        conTimeout(
          supabase.from('perfiles').select('*').eq('id', userObj.id).maybeSingle(),
          3500
        ),
        conTimeout(
          supabase
            .from('vehiculos')
            .select('*')
            .eq('conductor_id', userObj.id)
            .limit(1)
            .maybeSingle(),
          3500
        ),
      ]);

      const perfil = perfilRes?.data || null;
      const auto = autoRes?.data || null;

      if (!perfil) {
        setUsuario(null);
        return null;
      }

      const consolidado = {
        ...perfil,
        correo: perfil.correo || userObj.email || '',
        telefono: perfil.telefono || perfil.numero_yape_plin || '',
        calificacion: Number(perfil.calificacion ?? 5.0),
        total_viajes: Number(perfil.total_viajes ?? 0),
        saldo_billetera: Number(perfil.saldo_billetera ?? 0),
        estado_expediente:
          perfil.estado_expediente ||
          (perfil.conductor_habilitado ? 'verificado' : 'incompleto'),
        docs_verificados: perfil.docs_verificados || {
          dni: Boolean(perfil.doc_dni_url),
          licencia: Boolean(perfil.doc_licencia_url),
          soat: Boolean(perfil.doc_soat_url),
          fotoAuto: Boolean(perfil.doc_auto_url),
        },
        vehiculoObj: auto,
        vehiculo: auto ? `${auto.marca_modelo} (${auto.color || 'Blanco'})` : null,
        placa: auto?.placa || null,
      };

      setUsuario(consolidado);

      if (perfil.rol_actual && !localStorage.getItem(STORAGE_ROLE_KEY)) {
        setRolActivo(perfil.rol_actual);
        localStorage.setItem(STORAGE_ROLE_KEY, perfil.rol_actual);
      }

      return consolidado;
    } catch {
      return null;
    }
  }, []);

  // Inicialización de sesión real con Supabase Auth
  useEffect(() => {
    let montado = true;

    conTimeout(
      supabase.from('configuracion').select('*').eq('id', 1).maybeSingle(),
      3000
    )
      .then(({ data }) => {
        if (!montado) return;
        if (data?.porcentaje_comision != null) {
          setPorcentajeComision(Number(data.porcentaje_comision));
        }
        if (data?.retiro_minimo != null) {
          setRetiroMinimo(Number(data.retiro_minimo));
        }
      })
      .catch(() => {});

    supabase.auth.getSession().then(async ({ data }) => {
      if (!montado) return;
      const currentSession = data?.session || null;
      setSesion(currentSession);
      setAuthUser(currentSession?.user || null);

      if (currentSession?.user) {
        await cargarPerfilUsuario(currentSession.user);
      } else {
        setUsuario(null);
      }

      if (montado) setCargandoAuth(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!montado) return;
      setSesion(newSession);
      setAuthUser(newSession?.user || null);

      if (newSession?.user) {
        cargarPerfilUsuario(newSession.user);
      } else {
        setUsuario(null);
      }
    });

    return () => {
      montado = false;
      listener?.subscription?.unsubscribe();
    };
  }, [cargarPerfilUsuario]);

  // Suscripción en tiempo real a cambios de comisión y cambios de estado_expediente del usuario
  useEffect(() => {
    const canalConfig = supabase
      .channel('config-global-vivo')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'configuracion' },
        (payload) => {
          if (payload?.new?.porcentaje_comision != null) {
            setPorcentajeComision(Number(payload.new.porcentaje_comision));
          }
        }
      )
      .subscribe();

    let canalPerfil = null;
    if (authUser?.id) {
      canalPerfil = supabase
        .channel(`perfil-vivo-${authUser.id}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'perfiles',
            filter: `id=eq.${authUser.id}`,
          },
          () => {
            cargarPerfilUsuario(authUser);
          }
        )
        .subscribe();
    }

    return () => {
      supabase.removeChannel(canalConfig);
      if (canalPerfil) supabase.removeChannel(canalPerfil);
    };
  }, [authUser, cargarPerfilUsuario]);

  const recargarPerfil = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data?.session?.user) {
      return await cargarPerfilUsuario(data.session.user);
    }
    return null;
  }, [cargarPerfilUsuario]);

  const cambiarRol = useCallback(
    async (nuevoRol) => {
      setRolActivo(nuevoRol);
      localStorage.setItem(STORAGE_ROLE_KEY, nuevoRol);
      if (authUser?.id && usuario?.id) {
        await supabase
          .from('perfiles')
          .update({ rol_actual: nuevoRol })
          .eq('id', authUser.id);
      }
    },
    [authUser, usuario]
  );

  const actualizarComisionGlobal = useCallback(
    async (nuevoValor) => {
      const limpio = Number(Number(nuevoValor).toFixed(2));
      const { error } = await supabase.from('configuracion').upsert([
        {
          id: 1,
          porcentaje_comision: limpio,
          updated_at: new Date().toISOString(),
          updated_by: authUser?.id || null,
        },
      ]);
      if (error) throw error;
      setPorcentajeComision(limpio);
    },
    [authUser]
  );

  const cerrarSesion = useCallback(async () => {
    await supabase.auth.signOut();
    localStorage.removeItem(STORAGE_ROLE_KEY);
    localStorage.removeItem('huancago_usuario_actual');
    localStorage.removeItem('huancago_viajes_locales');
    localStorage.removeItem('huancago_viaje_activo');
    setSesion(null);
    setAuthUser(null);
    setUsuario(null);
    setRolActivo('pasajero');
  }, []);

  const perfilCompleto = verificarPerfilCompleto(usuario, rolActivo);
  const conductorVerificado = usuario?.estado_expediente === 'verificado';
  const porcentajeConductor = Number((100 - porcentajeComision).toFixed(2));

  return (
    <AuthContext.Provider
      value={{
        sesion,
        authUser,
        usuario,
        rolActivo,
        cargandoAuth,
        perfilCompleto,
        conductorVerificado,
        porcentajeComision,
        porcentajeConductor,
        retiroMinimo,
        recargarPerfil,
        cargarConfiguracionPlataforma,
        actualizarComisionGlobal,
        cambiarRol,
        cerrarSesion,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
