import React, { useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  AlertCircle,
  IdCard,
  Award,
  Shield,
  FileImage,
  CheckCircle2,
  Clock,
  Upload,
  Lock,
  Loader2,
} from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import { useAuth } from '../../context/authStore';
import LogoHuancaGo from '../../components/ui/LogoHuancaGo';

const CAMPO_URL_BD = {
  dni: 'doc_dni_url',
  licencia: 'doc_licencia_url',
  soat: 'doc_soat_url',
  fotoAuto: 'doc_auto_url',
};

export default function Verificacion() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef(null);
  const { authUser, usuario, conductorVerificado, recargarPerfil } = useAuth();

  const vieneDeBloqueo = searchParams.get('bloqueo') === '1';

  const [docActivo, setDocActivo] = useState(null);
  const [subiendoClave, setSubiendoClave] = useState(null);
  const [mensajeEstado, setMensajeEstado] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const estadoExpediente = usuario?.estado_expediente || 'incompleto';

  const tieneDoc = (clave) => {
    const col = CAMPO_URL_BD[clave];
    return Boolean(usuario?.[col] || usuario?.docs_verificados?.[clave]);
  };

  const abrirSelectorArchivo = (clave) => {
    setDocActivo(clave);
    setMensajeEstado('');
    setErrorMsg('');
    fileInputRef.current?.click();
  };

  const manejarSubidaReal = async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo || !docActivo || !authUser?.id) return;

    setSubiendoClave(docActivo);
    setErrorMsg('');
    setMensajeEstado('');

    try {
      const extension = archivo.name.split('.').pop()?.toLowerCase() || 'jpg';
      const rutaStorage = `${authUser.id}/${docActivo}_${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from('documentos-conductores')
        .upload(rutaStorage, archivo, { upsert: true });

      if (uploadError) {
        throw new Error(`Error al subir al bucket documentos-conductores: ${uploadError.message}`);
      }

      const { data: pubData } = supabase.storage
        .from('documentos-conductores')
        .getPublicUrl(rutaStorage);

      const urlPublica = pubData?.publicUrl || rutaStorage;
      const columnaBD = CAMPO_URL_BD[docActivo];

      const nuevoDocsJson = {
        dni: docActivo === 'dni' ? true : tieneDoc('dni'),
        licencia: docActivo === 'licencia' ? true : tieneDoc('licencia'),
        soat: docActivo === 'soat' ? true : tieneDoc('soat'),
        fotoAuto: docActivo === 'fotoAuto' ? true : tieneDoc('fotoAuto'),
      };

      const todosCargados = Object.values(nuevoDocsJson).every(Boolean);
      const nuevoEstadoExp =
        estadoExpediente === 'verificado'
          ? 'verificado'
          : todosCargados
          ? 'en_revision'
          : 'incompleto';

      const { error: dbErr } = await supabase
        .from('perfiles')
        .update({
          [columnaBD]: urlPublica,
          docs_verificados: nuevoDocsJson,
          estado_expediente: nuevoEstadoExp,
          motivo_rechazo: null,
        })
        .eq('id', authUser.id);

      if (dbErr) throw dbErr;

      await recargarPerfil();
      setMensajeEstado(
        todosCargados
          ? 'Documento actualizado. Tu expediente completo fue enviado a revisión administrativa.'
          : 'Archivo subido correctamente. Completa los documentos restantes.'
      );
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubiendoClave(null);
      e.target.value = '';
    }
  };

  const itemsDoc = [
    { clave: 'dni', titulo: 'DNI (Documento de Identidad)', icono: IdCard },
    { clave: 'licencia', titulo: 'Licencia de Conducir MTC', icono: Award },
    { clave: 'soat', titulo: 'Certificado SOAT Vigente', icono: Shield },
    { clave: 'fotoAuto', titulo: 'Foto Frontal del Vehículo', icono: FileImage },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-6 max-w-md mx-auto">
      <input
        type="file"
        ref={fileInputRef}
        onChange={manejarSubidaReal}
        accept="image/*,.pdf"
        className="hidden"
      />

      {/* Cabecera */}
      <div className="flex items-center justify-between mb-6">
        <button
          type="button"
          onClick={() => navigate('/conductor/inicio')}
          className="w-10 h-10 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-800"
        >
          <ArrowLeft size={19} />
        </button>
        <LogoHuancaGo variant="full" size="sm" />
        <div className="w-10" />
      </div>

      {/* Aviso de bloqueo de seguridad si intentó publicar ruta sin estar verificado */}
      {vieneDeBloqueo && !conductorVerificado && (
        <div className="mb-4 p-4 rounded-2xl bg-[#0F172A] text-white flex items-start gap-3">
          <Lock size={18} className="text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-extrabold text-amber-400 uppercase tracking-wider">
              Bloqueo de seguridad activo
            </p>
            <p className="text-slate-300 mt-0.5">
              Por seguridad de la comunidad universitaria, solo los conductores con expediente aprobado pueden publicar rutas activas.
            </p>
          </div>
        </div>
      )}

      {/* Banner Estado del Expediente */}
      <div
        className={`p-5 rounded-3xl border flex items-start gap-4 mb-5 ${
          conductorVerificado
            ? 'bg-emerald-50 border-emerald-200'
            : estadoExpediente === 'rechazado'
            ? 'bg-red-50 border-red-200'
            : 'bg-[#FFFBEB] border-amber-200'
        }`}
      >
        <div
          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
            conductorVerificado
              ? 'bg-brand-green text-white'
              : estadoExpediente === 'rechazado'
              ? 'bg-red-500 text-white'
              : 'bg-amber-100 text-amber-600'
          }`}
        >
          {conductorVerificado ? (
            <CheckCircle2 size={24} />
          ) : estadoExpediente === 'en_revision' ? (
            <Clock size={24} />
          ) : (
            <AlertCircle size={24} />
          )}
        </div>
        <div>
          <h2
            className={`text-sm font-extrabold uppercase tracking-wide ${
              conductorVerificado
                ? 'text-emerald-800'
                : estadoExpediente === 'rechazado'
                ? 'text-red-700'
                : 'text-amber-700'
            }`}
          >
            {conductorVerificado
              ? 'Expediente Verificado'
              : estadoExpediente === 'en_revision'
              ? 'En Revisión Administrativa'
              : estadoExpediente === 'rechazado'
              ? 'Expediente Rechazado'
              : 'Expediente Incompleto'}
          </h2>
          <p className="text-xs text-gray-600 mt-1 leading-relaxed">
            {conductorVerificado
              ? 'Tus documentos fueron aprobados. Ya puedes publicar rutas compartidas.'
              : estadoExpediente === 'rechazado'
              ? usuario?.motivo_rechazo || 'Actualiza los documentos observados para una nueva revisión.'
              : estadoExpediente === 'en_revision'
              ? 'Tus 4 documentos fueron recibidos y están pendientes de validación por un administrador.'
              : 'Sube los 4 documentos obligatorios para solicitar tu habilitación como conductor.'}
          </p>
        </div>
      </div>

      {mensajeEstado && (
        <div className="mb-4 p-3.5 rounded-2xl bg-brand-light border border-emerald-200 text-xs font-semibold text-emerald-900">
          {mensajeEstado}
        </div>
      )}

      {errorMsg && (
        <div className="mb-4 p-3.5 rounded-2xl bg-red-50 border border-red-100 text-xs font-semibold text-red-600">
          {errorMsg}
        </div>
      )}

      <p className="text-[11px] font-extrabold text-gray-400 tracking-wider uppercase mb-3 px-1">
        Documentación Obligatoria
      </p>

      <div className="space-y-3">
        {itemsDoc.map((item) => {
          const IconComp = item.icono;
          const listo = tieneDoc(item.clave);
          const estaSubiendo = subiendoClave === item.clave;

          return (
            <div
              key={item.clave}
              className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between"
            >
              <div className="flex items-center gap-3.5 min-w-0 pr-2">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                    listo
                      ? 'bg-brand-light text-brand-green'
                      : 'bg-amber-50 text-amber-600'
                  }`}
                >
                  <IconComp size={21} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-extrabold text-gray-900 text-sm truncate">
                    {item.titulo}
                  </h3>
                  <span
                    className={`text-[10px] font-extrabold uppercase mt-1 inline-flex items-center gap-1 ${
                      listo ? 'text-brand-green' : 'text-amber-600'
                    }`}
                  >
                    {listo ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                    <span>{listo ? 'Cargado en Storage' : 'Pendiente por subir'}</span>
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={Boolean(subiendoClave)}
                onClick={() => abrirSelectorArchivo(item.clave)}
                className={`px-3.5 py-2 rounded-xl text-[11px] font-extrabold shrink-0 flex items-center gap-1.5 ${
                  listo
                    ? 'bg-gray-100 text-gray-700'
                    : 'bg-[#0F172A] text-white'
                }`}
              >
                {estaSubiendo ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Upload size={13} />
                )}
                <span>{listo ? 'Reemplazar' : 'Subir'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
