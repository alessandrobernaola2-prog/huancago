import React, { useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  UserCheck,
  Car,
  GraduationCap,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Upload,
  IdCard,
  Award,
  Shield,
  FileImage,
  AlertCircle,
  Loader2,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  MailCheck,
} from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import { useAuth, REGEX_CORREO_INSTITUCIONAL } from '../../context/authStore';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';

export default function RegistroPerfil() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef(null);

  const { authUser, usuario, rolActivo, recargarPerfil, cambiarRol } = useAuth();
  const rolInicial = searchParams.get('rol') || rolActivo || 'pasajero';

  const [rol, setRol] = useState(rolInicial);
  const [pasoWizard, setPasoWizard] = useState(1);

  // Campos de contraseña para creación de cuenta nueva
  const [password, setPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);

  // Estado si Supabase Auth solicita confirmación de correo tras signUp
  const [esperandoConfirmacionEmail, setEsperandoConfirmacionEmail] = useState(false);
  const [codigoConfirmacion, setCodigoConfirmacion] = useState('');
  const [verificandoCodigo, setVerificandoCodigo] = useState(false);

  const [guardando, setGuardando] = useState(false);
  const [subiendoDoc, setSubiendoDoc] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const [form, setForm] = useState(() => ({
    correo: usuario?.correo || authUser?.email || '',
    dni: usuario?.dni || '',
    nombres: usuario?.nombres || '',
    apellidos: usuario?.apellidos || '',
    telefono: usuario?.telefono || '',
    universidad: usuario?.universidad || 'Universidad Continental',
    codigo_estudiante: usuario?.codigo_estudiante || '',
    licencia_conducir: usuario?.licencia_conducir || '',
    soat_vigente: usuario?.soat_vigente || '',
    marca_modelo: usuario?.vehiculoObj?.marca_modelo || '',
    anio: usuario?.vehiculoObj?.anio || 2023,
    placa: usuario?.vehiculoObj?.placa || '',
    color: usuario?.vehiculoObj?.color || 'Blanco',
    carroceria: usuario?.vehiculoObj?.carroceria || 'Sedán',
    capacidad_total: usuario?.vehiculoObj?.capacidad_total || 4,
  }));

  const [urlsDocs, setUrlsDocs] = useState(() => ({
    dni: usuario?.doc_dni_url || (usuario?.docs_verificados?.dni ? 'registrado' : ''),
    licencia:
      usuario?.doc_licencia_url || (usuario?.docs_verificados?.licencia ? 'registrado' : ''),
    soat: usuario?.doc_soat_url || (usuario?.docs_verificados?.soat ? 'registrado' : ''),
    fotoAuto:
      usuario?.doc_auto_url || (usuario?.docs_verificados?.fotoAuto ? 'registrado' : ''),
  }));
  const [docClaveActiva, setDocClaveActiva] = useState(null);
  const [sincronizadoUid, setSincronizadoUid] = useState(usuario?.id || null);

  if (usuario?.id && sincronizadoUid !== usuario.id) {
    setSincronizadoUid(usuario.id);
    setForm((prev) => ({
      ...prev,
      correo: usuario.correo || authUser?.email || prev.correo,
      dni: usuario.dni || prev.dni,
      nombres: usuario.nombres || prev.nombres,
      apellidos: usuario.apellidos || prev.apellidos,
      telefono: usuario.telefono || prev.telefono,
      universidad: usuario.universidad || prev.universidad,
      codigo_estudiante: usuario.codigo_estudiante || prev.codigo_estudiante,
      licencia_conducir: usuario.licencia_conducir || prev.licencia_conducir,
      soat_vigente: usuario.soat_vigente || prev.soat_vigente,
      marca_modelo: usuario.vehiculoObj?.marca_modelo || prev.marca_modelo,
      anio: usuario.vehiculoObj?.anio || prev.anio,
      placa: usuario.vehiculoObj?.placa || prev.placa,
      color: usuario.vehiculoObj?.color || prev.color,
      carroceria: usuario.vehiculoObj?.carroceria || prev.carroceria,
      capacidad_total: usuario.vehiculoObj?.capacidad_total || prev.capacidad_total,
    }));
    setUrlsDocs({
      dni: usuario.doc_dni_url || (usuario.docs_verificados?.dni ? 'registrado' : ''),
      licencia:
        usuario.doc_licencia_url || (usuario.docs_verificados?.licencia ? 'registrado' : ''),
      soat: usuario.doc_soat_url || (usuario.docs_verificados?.soat ? 'registrado' : ''),
      fotoAuto:
        usuario.doc_auto_url || (usuario.docs_verificados?.fotoAuto ? 'registrado' : ''),
    });
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrorMsg('');
  };

  const validarPasoUno = () => {
    const correoLimpio = form.correo.trim().toLowerCase();
    if (rol === 'pasajero' && !REGEX_CORREO_INSTITUCIONAL.test(correoLimpio)) {
      setErrorMsg(
        'Para registrarte como Pasajero debes usar tu correo institucional (@continental.edu.pe o @uncp.edu.pe).'
      );
      return false;
    }
    if (rol === 'conductor' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)) {
      setErrorMsg('Ingresa un correo electrónico válido.');
      return false;
    }

    // Si aún no tiene sesión activa, exigir creación y confirmación de contraseña
    if (!authUser) {
      if (password.length < 6) {
        setErrorMsg('Tu contraseña debe tener al menos 6 caracteres.');
        return false;
      }
      if (password !== confirmarPassword) {
        setErrorMsg('Las contraseñas ingresadas no coinciden.');
        return false;
      }
    }

    if (!/^\d{8}$/.test(form.dni.trim())) {
      setErrorMsg('El DNI debe contener exactamente 8 dígitos numéricos.');
      return false;
    }
    if (!/^\d{9}$/.test(form.telefono.trim())) {
      setErrorMsg('El número de celular debe contener 9 dígitos numéricos.');
      return false;
    }
    if (!form.nombres.trim() || !form.apellidos.trim()) {
      setErrorMsg('Completa tus nombres y apellidos completos.');
      return false;
    }
    if (rol === 'pasajero' && !form.codigo_estudiante.trim()) {
      setErrorMsg('Ingresa tu código de estudiante universitario.');
      return false;
    }
    if (rol === 'conductor' && (!form.licencia_conducir.trim() || !form.soat_vigente.trim())) {
      setErrorMsg('Ingresa el número de tu Licencia de Conducir y tu póliza SOAT vigente.');
      return false;
    }
    return true;
  };

  const persistirPerfilBase = async (userId) => {
    const estadoExpedienteActual =
      rol === 'conductor'
        ? usuario?.estado_expediente === 'verificado'
          ? 'verificado'
          : urlsDocs.dni && urlsDocs.licencia && urlsDocs.soat && urlsDocs.fotoAuto
          ? 'en_revision'
          : 'incompleto'
        : usuario?.estado_expediente || 'incompleto';

    const payloadPerfil = {
      id: userId,
      correo: form.correo.trim().toLowerCase(),
      dni: form.dni.trim(),
      nombres: form.nombres.trim(),
      apellidos: form.apellidos.trim(),
      telefono: form.telefono.trim(),
      numero_yape_plin: form.telefono.trim(),
      universidad: rol === 'pasajero' ? form.universidad : usuario?.universidad || null,
      codigo_estudiante:
        rol === 'pasajero'
          ? form.codigo_estudiante.trim()
          : usuario?.codigo_estudiante || null,
      rol_actual: rol,
      licencia_conducir:
        rol === 'conductor'
          ? form.licencia_conducir.trim()
          : usuario?.licencia_conducir || null,
      soat_vigente:
        rol === 'conductor' ? form.soat_vigente.trim() : usuario?.soat_vigente || null,
      estado_expediente: estadoExpedienteActual,
      doc_dni_url: rol === 'conductor' ? urlsDocs.dni || null : usuario?.doc_dni_url || null,
      doc_licencia_url:
        rol === 'conductor' ? urlsDocs.licencia || null : usuario?.doc_licencia_url || null,
      doc_soat_url: rol === 'conductor' ? urlsDocs.soat || null : usuario?.doc_soat_url || null,
      doc_auto_url:
        rol === 'conductor' ? urlsDocs.fotoAuto || null : usuario?.doc_auto_url || null,
      docs_verificados:
        rol === 'conductor'
          ? {
              dni: Boolean(urlsDocs.dni),
              licencia: Boolean(urlsDocs.licencia),
              soat: Boolean(urlsDocs.soat),
              fotoAuto: Boolean(urlsDocs.fotoAuto),
            }
          : usuario?.docs_verificados || {
              dni: false,
              licencia: false,
              soat: false,
              fotoAuto: false,
            },
    };

    const { error: errorPerfil } = await supabase
      .from('perfiles')
      .upsert([payloadPerfil], { onConflict: 'id' });

    if (errorPerfil) throw errorPerfil;
  };

  /**
   * Crea la cuenta en Supabase Auth con correo y contraseña si el visitante aún no está autenticado.
   * Retorna el userId autenticado si obtuvo sesión inmediata, o null si requiere confirmar email.
   */
  const asegurarCuentaConPassword = async () => {
    if (authUser?.id) return authUser.id;

    const correoLimpio = form.correo.trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email: correoLimpio,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/login?rol=${rol}`,
        data: {
          nombres: form.nombres.trim(),
          apellidos: form.apellidos.trim(),
          dni: form.dni.trim(),
          telefono: form.telefono.trim(),
          universidad: rol === 'pasajero' ? form.universidad : '',
          codigo_estudiante: rol === 'pasajero' ? form.codigo_estudiante.trim() : '',
          rol_actual: rol,
          licencia_conducir: rol === 'conductor' ? form.licencia_conducir.trim() : '',
          soat_vigente: rol === 'conductor' ? form.soat_vigente.trim() : '',
        },
      },
    });

    if (error) {
      if (error.message.toLowerCase().includes('already registered')) {
        throw new Error(
          'Este correo ya tiene una cuenta registrada. Ve a Iniciar Sesión e ingresa con tu contraseña.'
        );
      }
      throw error;
    }

    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error(
        'Este correo ya está registrado. Inicia sesión con tu contraseña o recupérala en la pantalla anterior.'
      );
    }

    // Si Supabase devolvió sesión inmediata (Confirm email desactivado)
    if (data?.session?.user?.id) {
      return data.session.user.id;
    }

    // Si Supabase requiere confirmación de correo antes de activar la sesión
    setEsperandoConfirmacionEmail(true);
    return null;
  };

  const avanzarPasoConductor = async () => {
    if (!validarPasoUno()) return;

    setGuardando(true);
    setErrorMsg('');
    try {
      const uid = await asegurarCuentaConPassword();
      if (!uid) {
        // Quedó en pantalla de confirmación de correo; tras confirmar avanzará al Paso 2
        return;
      }
      await persistirPerfilBase(uid);
      await recargarPerfil();
      setPasoWizard(2);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const confirmarCodigoActivacion = async (e) => {
    e.preventDefault();
    if (!codigoConfirmacion.trim()) return;

    setVerificandoCodigo(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: form.correo.trim().toLowerCase(),
        token: codigoConfirmacion.trim(),
        type: 'signup',
      });

      if (error) {
        throw new Error(
          'Código incorrecto o expirado. Revisa tu bandeja o abre el enlace enviado a tu correo.'
        );
      }

      const uid = data?.user?.id || data?.session?.user?.id;
      if (uid) {
        await persistirPerfilBase(uid);
        await cambiarRol(rol);
        await recargarPerfil();
      }

      setEsperandoConfirmacionEmail(false);
      if (rol === 'conductor') {
        setPasoWizard(2);
      } else {
        navigate('/pasajero/inicio', { replace: true });
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setVerificandoCodigo(false);
    }
  };

  const seleccionarArchivoDoc = (clave) => {
    setDocClaveActiva(clave);
    setErrorMsg('');
    fileInputRef.current?.click();
  };

  const subirDocumentoStorage = async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo || !docClaveActiva) return;

    const { data: sessionData } = await supabase.auth.getSession();
    const uidActual = authUser?.id || sessionData?.session?.user?.id;
    if (!uidActual) {
      setErrorMsg('Tu sesión aún no está activa. Confirma tu correo primero.');
      return;
    }

    setSubiendoDoc(docClaveActiva);
    setErrorMsg('');

    try {
      const ext = archivo.name.split('.').pop()?.toLowerCase() || 'jpg';
      const rutaStorage = `${uidActual}/${docClaveActiva}_${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('documentos-conductores')
        .upload(rutaStorage, archivo, { upsert: true });

      if (uploadError) {
        throw new Error(
          `No se pudo subir el documento al bucket documentos-conductores: ${uploadError.message}`
        );
      }

      const { data: pubData } = supabase.storage
        .from('documentos-conductores')
        .getPublicUrl(rutaStorage);

      const urlFinal = pubData?.publicUrl || rutaStorage;
      setUrlsDocs((prev) => ({ ...prev, [docClaveActiva]: urlFinal }));
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubiendoDoc(null);
      e.target.value = '';
    }
  };

  const finalizarRegistro = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!validarPasoUno()) return;

    if (rol === 'conductor') {
      if (!form.marca_modelo.trim() || !form.placa.trim() || !form.color.trim()) {
        setErrorMsg('Completa todos los datos de tu vehículo (marca/modelo, placa y color).');
        return;
      }
      const capacidad = Number(form.capacidad_total);
      if (capacidad < 1 || capacidad > 6) {
        setErrorMsg('La capacidad de asientos debe estar entre 1 y 6.');
        return;
      }
      if (!urlsDocs.dni || !urlsDocs.licencia || !urlsDocs.soat || !urlsDocs.fotoAuto) {
        setErrorMsg(
          'Debes subir obligatoriamente los 4 documentos (DNI, Licencia, SOAT y Foto frontal del vehículo).'
        );
        return;
      }
    }

    setGuardando(true);
    try {
      const uid = await asegurarCuentaConPassword();
      if (!uid) {
        // Espera confirmación de correo
        return;
      }

      await persistirPerfilBase(uid);

      if (rol === 'conductor') {
        const payloadVehiculo = {
          conductor_id: uid,
          marca_modelo: form.marca_modelo.trim(),
          anio: Number(form.anio),
          placa: form.placa.trim().toUpperCase(),
          color: form.color.trim(),
          carroceria: form.carroceria,
          capacidad_total: Number(form.capacidad_total),
        };

        const { data: autoExistente } = await supabase
          .from('vehiculos')
          .select('id')
          .eq('conductor_id', uid)
          .maybeSingle();

        if (autoExistente?.id) {
          const { error: errUpd } = await supabase
            .from('vehiculos')
            .update(payloadVehiculo)
            .eq('id', autoExistente.id);
          if (errUpd) throw errUpd;
        } else {
          const { error: errIns } = await supabase
            .from('vehiculos')
            .insert([payloadVehiculo]);
          if (errIns) throw errIns;
        }

        await supabase
          .from('perfiles')
          .update({ estado_expediente: 'en_revision' })
          .eq('id', uid)
          .neq('estado_expediente', 'verificado');
      }

      await cambiarRol(rol);
      await recargarPerfil();

      navigate(rol === 'conductor' ? '/conductor/inicio' : '/pasajero/inicio', {
        replace: true,
      });
    } catch (err) {
      setErrorMsg(`Error al guardar tu registro: ${err.message}`);
    } finally {
      setGuardando(false);
    }
  };

  const listaDocumentosRequeridos = [
    { clave: 'dni', label: 'DNI (Anverso legible)', icono: IdCard },
    { clave: 'licencia', label: 'Licencia de Conducir MTC', icono: Award },
    { clave: 'soat', label: 'Certificado SOAT Vigente', icono: Shield },
    { clave: 'fotoAuto', label: 'Foto Frontal del Vehículo (Placa visible)', icono: FileImage },
  ];

  // Vista intermedia cuando Supabase solicita activar el correo recién creado con contraseña
  if (esperandoConfirmacionEmail) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] p-6 max-w-md mx-auto flex flex-col justify-between">
        <div className="flex items-center justify-center pt-2">
          <LogoHuancaGo variant="full" size="md" />
        </div>

        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4 my-auto">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-brand-light text-brand-green flex items-center justify-center mx-auto">
              <MailCheck size={28} />
            </div>
            <h2 className="text-xl font-extrabold text-gray-900">
              Activa tu nueva cuenta
            </h2>
            <p className="text-xs text-gray-500 leading-relaxed">
              Tu contraseña ya fue registrada. Enviamos un mensaje de confirmación a{' '}
              <b>{form.correo}</b>. Ingresa el código recibido o abre el enlace del correo para continuar.
            </p>
          </div>

          <form onSubmit={confirmarCodigoActivacion} className="space-y-3">
            <div className="bg-[#F8FAFC] p-3.5 rounded-2xl border border-gray-200 focus-within:border-brand-green flex items-center gap-3">
              <KeyRound size={18} className="text-gray-400 shrink-0" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                value={codigoConfirmacion}
                onChange={(e) => setCodigoConfirmacion(e.target.value.replace(/\D/g, ''))}
                placeholder="Código de confirmación"
                className="w-full bg-transparent text-sm font-extrabold tracking-widest text-gray-900 focus:outline-none"
              />
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-xs text-red-600 font-semibold">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={verificandoCodigo || codigoConfirmacion.length < 6}
              className="w-full bg-brand-green hover:bg-brand-dark disabled:opacity-50 text-white font-extrabold py-3.5 rounded-2xl text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              {verificandoCodigo && <Loader2 size={15} className="animate-spin" />}
              <span>Confirmar código y continuar</span>
            </button>
          </form>

          <button
            type="button"
            onClick={() => navigate(`/login?rol=${rol}`)}
            className="w-full py-3 rounded-2xl bg-gray-100 text-gray-800 text-xs font-extrabold"
          >
            Ya abrí el enlace del correo • Ir a Iniciar Sesión
          </button>
        </div>

        <p className="text-center text-xs text-gray-400">
          HuancaGo • Seguridad de Cuentas
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 max-w-md mx-auto pb-14">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf"
        onChange={subirDocumentoStorage}
        className="hidden"
      />

      {/* Cabecera */}
      <div className="flex items-center justify-between mb-6">
        <button
          type="button"
          onClick={() =>
            rol === 'conductor' && pasoWizard === 2
              ? setPasoWizard(1)
              : navigate(`/login?rol=${rol}`)
          }
          className="w-10 h-10 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-700"
        >
          <ArrowLeft size={19} />
        </button>
        <LogoHuancaGo variant="full" size="sm" />
        <div className="w-10" />
      </div>

      {/* Selector de Rol */}
      <div className="grid grid-cols-2 bg-gray-200/70 p-1 rounded-2xl mb-5">
        <button
          type="button"
          onClick={() => {
            setRol('pasajero');
            setPasoWizard(1);
            setErrorMsg('');
          }}
          className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            rol === 'pasajero' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
          }`}
        >
          <GraduationCap size={16} />
          <span>Cuenta Pasajero</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRol('conductor');
            setErrorMsg('');
          }}
          className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            rol === 'conductor' ? 'bg-white text-brand-green shadow-sm' : 'text-gray-500'
          }`}
        >
          <Car size={16} />
          <span>Cuenta Conductor</span>
        </button>
      </div>

      {/* Indicador de Progreso del Wizard para Conductores */}
      {rol === 'conductor' && (
        <div className="mb-5 bg-white p-3.5 rounded-2xl border border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center ${
                pasoWizard === 1
                  ? 'bg-brand-green text-white'
                  : 'bg-emerald-100 text-brand-green'
              }`}
            >
              1
            </span>
            <span className="text-xs font-bold text-gray-800">Cuenta y Datos</span>
          </div>
          <div className="h-0.5 w-8 bg-gray-200" />
          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center ${
                pasoWizard === 2 ? 'bg-brand-green text-white' : 'bg-gray-100 text-gray-400'
              }`}
            >
              2
            </span>
            <span
              className={`text-xs font-bold ${
                pasoWizard === 2 ? 'text-gray-900' : 'text-gray-400'
              }`}
            >
              Auto y Documentos
            </span>
          </div>
        </div>
      )}

      <form onSubmit={finalizarRegistro} className="space-y-4">
        {/* PASO 1: CREDENCIALES CON CONTRASEÑA Y DATOS PERSONALES */}
        {pasoWizard === 1 && (
          <>
            {/* Bloque de Acceso: Correo y Contraseña */}
            <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-brand-green">
                <Lock size={15} />
                <span>Credenciales de Inicio de Sesión</span>
              </div>

              <div>
                <label className="text-[11px] font-bold text-gray-400 uppercase">
                  {rol === 'pasajero'
                    ? 'Correo Institucional (@continental / @uncp)'
                    : 'Correo Electrónico'}
                </label>
                <input
                  type="email"
                  name="correo"
                  autoComplete="email"
                  readOnly={Boolean(authUser?.email)}
                  required
                  value={form.correo}
                  onChange={handleChange}
                  placeholder={
                    rol === 'pasajero'
                      ? 'codigo@continental.edu.pe'
                      : 'conductor@correo.com'
                  }
                  className={`w-full mt-1 border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-brand-green ${
                    authUser?.email ? 'bg-gray-100 text-gray-600' : 'bg-[#F8FAFC] text-gray-900'
                  }`}
                />
              </div>

              {!authUser && (
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-gray-400 uppercase">
                      Crear Contraseña (mín. 6 caracteres)
                    </label>
                    <div className="mt-1 flex items-center gap-2 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2.5 focus-within:border-brand-green">
                      <input
                        type={mostrarPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setErrorMsg('');
                        }}
                        placeholder="Mínimo 6 caracteres"
                        className="w-full bg-transparent text-sm font-semibold text-gray-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setMostrarPassword(!mostrarPassword)}
                        className="text-gray-400 hover:text-gray-700 shrink-0"
                      >
                        {mostrarPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-gray-400 uppercase">
                      Confirmar Contraseña
                    </label>
                    <input
                      type={mostrarPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={confirmarPassword}
                      onChange={(e) => {
                        setConfirmarPassword(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="Repite tu contraseña"
                      className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-gray-900 focus:outline-none focus:border-brand-green"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Bloque de Identidad Personal */}
            <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-brand-green">
                <UserCheck size={16} />
                <span>
                  {rol === 'pasajero'
                    ? 'Datos Personales y Universitarios'
                    : 'Datos Personales y Licencias'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-400 uppercase">
                    DNI (8 dígitos)
                  </label>
                  <input
                    type="text"
                    name="dni"
                    inputMode="numeric"
                    maxLength={8}
                    required
                    value={form.dni}
                    onChange={(e) =>
                      setForm({ ...form, dni: e.target.value.replace(/\D/g, '') })
                    }
                    placeholder="74595918"
                    className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-brand-green"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-400 uppercase">
                    Celular (Yape/Plin)
                  </label>
                  <input
                    type="text"
                    name="telefono"
                    inputMode="numeric"
                    maxLength={9}
                    required
                    value={form.telefono}
                    onChange={(e) =>
                      setForm({ ...form, telefono: e.target.value.replace(/\D/g, '') })
                    }
                    placeholder="964820115"
                    className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-brand-green"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-400 uppercase">
                    Nombres
                  </label>
                  <input
                    type="text"
                    name="nombres"
                    required
                    value={form.nombres}
                    onChange={handleChange}
                    placeholder="Tus nombres"
                    className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-brand-green"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-400 uppercase">
                    Apellidos
                  </label>
                  <input
                    type="text"
                    name="apellidos"
                    required
                    value={form.apellidos}
                    onChange={handleChange}
                    placeholder="Tus apellidos"
                    className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-brand-green"
                  />
                </div>
              </div>

              {rol === 'pasajero' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-gray-400 uppercase">
                      Universidad
                    </label>
                    <select
                      name="universidad"
                      value={form.universidad}
                      onChange={handleChange}
                      className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-semibold focus:outline-none focus:border-brand-green"
                    >
                      <option value="Universidad Continental">U. Continental</option>
                      <option value="UNCP">UNCP</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-400 uppercase">
                      Código Estudiante
                    </label>
                    <input
                      type="text"
                      name="codigo_estudiante"
                      required
                      value={form.codigo_estudiante}
                      onChange={handleChange}
                      placeholder="Código universitario"
                      className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-brand-green"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-gray-400 uppercase">
                      N° Licencia MTC
                    </label>
                    <input
                      type="text"
                      name="licencia_conducir"
                      required
                      value={form.licencia_conducir}
                      onChange={handleChange}
                      placeholder="Q74595918"
                      className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold uppercase focus:outline-none focus:border-brand-green"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-400 uppercase">
                      Póliza SOAT
                    </label>
                    <input
                      type="text"
                      name="soat_vigente"
                      required
                      value={form.soat_vigente}
                      onChange={handleChange}
                      placeholder="N° Póliza vigente"
                      className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold uppercase focus:outline-none focus:border-brand-green"
                    />
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* PASO 2 (EXCLUSIVO CONDUCTOR): VEHÍCULO Y CARGA DE 4 DOCUMENTOS */}
        {rol === 'conductor' && pasoWizard === 2 && (
          <>
            <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-brand-green">
                <Car size={16} />
                <span>Datos del Vehículo</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-gray-400 uppercase">
                    Marca y Modelo
                  </label>
                  <input
                    type="text"
                    name="marca_modelo"
                    required
                    value={form.marca_modelo}
                    onChange={handleChange}
                    placeholder="Toyota Yaris"
                    className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold focus:outline-none focus:border-brand-green"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-400 uppercase">
                    Placa de Rodaje
                  </label>
                  <input
                    type="text"
                    name="placa"
                    maxLength={8}
                    required
                    value={form.placa}
                    onChange={(e) =>
                      setForm({ ...form, placa: e.target.value.toUpperCase() })
                    }
                    placeholder="W3K-418"
                    className="w-full mt-1 bg-[#FACC15]/25 border border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-black uppercase focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold text-gray-400 uppercase">Año</label>
                  <input
                    type="number"
                    name="anio"
                    min={2005}
                    max={2027}
                    required
                    value={form.anio}
                    onChange={handleChange}
                    className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-semibold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-400 uppercase">Color</label>
                  <input
                    type="text"
                    name="color"
                    required
                    value={form.color}
                    onChange={handleChange}
                    placeholder="Blanco"
                    className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-semibold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-gray-400 uppercase">
                    Asientos (1-6)
                  </label>
                  <input
                    type="number"
                    name="capacidad_total"
                    min={1}
                    max={6}
                    required
                    value={form.capacidad_total}
                    onChange={handleChange}
                    className="w-full mt-1 bg-[#F8FAFC] border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-semibold focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Carga Obligatoria de los 4 Documentos */}
            <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-3">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-brand-green block">
                  Expediente Obligatorio (4 Documentos)
                </span>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Un administrador revisará estos archivos para habilitar la publicación de tus rutas.
                </p>
              </div>

              <div className="space-y-2.5">
                {listaDocumentosRequeridos.map((doc) => {
                  const Icono = doc.icono;
                  const cargado = Boolean(urlsDocs[doc.clave]);
                  const estaSubiendo = subiendoDoc === doc.clave;

                  return (
                    <div
                      key={doc.clave}
                      className="p-3 rounded-2xl bg-[#F8FAFC] border border-gray-200/70 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            cargado
                              ? 'bg-brand-light text-brand-green'
                              : 'bg-amber-50 text-amber-600'
                          }`}
                        >
                          <Icono size={18} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-gray-900 truncate">
                            {doc.label}
                          </p>
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              cargado ? 'text-brand-green' : 'text-amber-600'
                            }`}
                          >
                            {cargado ? 'Archivo subido' : 'Obligatorio'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(subiendoDoc)}
                        onClick={() => seleccionarArchivoDoc(doc.clave)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 shrink-0 ${
                          cargado
                            ? 'bg-white border border-gray-200 text-gray-700'
                            : 'bg-[#0F172A] text-white'
                        }`}
                      >
                        {estaSubiendo ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Upload size={13} />
                        )}
                        <span>{cargado ? 'Cambiar' : 'Subir'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-100 text-xs text-red-600 font-semibold flex items-start gap-2">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {rol === 'conductor' && pasoWizard === 1 ? (
          <button
            type="button"
            disabled={guardando}
            onClick={avanzarPasoConductor}
            className="w-full bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white font-extrabold py-4 rounded-2xl shadow-md flex items-center justify-center gap-2 text-xs uppercase tracking-wider"
          >
            {guardando && <Loader2 size={16} className="animate-spin" />}
            <span>
              {guardando
                ? 'Creando cuenta...'
                : 'Siguiente: Vehículo y Documentos'}
            </span>
            {!guardando && <ArrowRight size={16} />}
          </button>
        ) : (
          <button
            type="submit"
            disabled={guardando || Boolean(subiendoDoc)}
            className="w-full bg-brand-green hover:bg-brand-dark disabled:opacity-60 text-white font-extrabold py-4 rounded-2xl shadow-md flex items-center justify-center gap-2 text-xs uppercase tracking-wider"
          >
            {guardando ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <CheckCircle2 size={18} />
            )}
            <span>
              {guardando
                ? 'Registrando cuenta...'
                : rol === 'conductor'
                ? 'Enviar expediente y finalizar'
                : 'Crear cuenta e ingresar'}
            </span>
          </button>
        )}
      </form>

      {!authUser && (
        <p className="text-center text-xs text-gray-500 mt-5">
          ¿Ya tienes una cuenta creada?{' '}
          <button
            type="button"
            onClick={() => navigate(`/login?rol=${rol}`)}
            className="font-extrabold text-brand-green hover:underline"
          >
            Inicia sesión aquí
          </button>
        </p>
      )}
    </div>
  );
}
