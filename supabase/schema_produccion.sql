-- =========================================================================
-- HUANCAGO - ESQUEMA DE PRODUCCIÓN COMPLETO (SUPABASE POSTGRESQL)
-- Archivo: supabase/schema_produccion.sql
-- Incluye: Tablas, Migraciones Compatibles, Storage, Triggers, RPCs y RLS
-- =========================================================================

-- Extensiones requeridas
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =========================================================================
-- 1. TABLA DE CONFIGURACIÓN GLOBAL DE LA PLATAFORMA (COMISIÓN DINÁMICA)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.configuracion (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  porcentaje_comision NUMERIC(5,2) NOT NULL DEFAULT 10.00 CHECK (porcentaje_comision >= 0.00 AND porcentaje_comision <= 50.00),
  retiro_minimo NUMERIC(10,2) NOT NULL DEFAULT 10.00,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by UUID
);

INSERT INTO public.configuracion (id, porcentaje_comision, retiro_minimo)
VALUES (1, 10.00, 10.00)
ON CONFLICT (id) DO NOTHING;

-- =========================================================================
-- 2. TABLA DE PERFILES (PASAJEROS, CONDUCTORES Y ADMINISTRADORES)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.perfiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  correo TEXT UNIQUE NOT NULL,
  dni TEXT,
  nombres TEXT NOT NULL,
  apellidos TEXT,
  telefono TEXT,
  universidad TEXT,
  codigo_estudiante TEXT,
  rol_actual TEXT NOT NULL DEFAULT 'pasajero' CHECK (rol_actual IN ('pasajero', 'conductor', 'admin')),
  es_admin BOOLEAN DEFAULT FALSE,
  conductor_habilitado BOOLEAN DEFAULT FALSE,
  estado_expediente TEXT NOT NULL DEFAULT 'incompleto' CHECK (estado_expediente IN ('incompleto', 'en_revision', 'verificado', 'rechazado')),
  motivo_rechazo TEXT,
  licencia_conducir TEXT,
  soat_vigente TEXT,
  doc_dni_url TEXT,
  doc_licencia_url TEXT,
  doc_soat_url TEXT,
  doc_auto_url TEXT,
  docs_verificados JSONB DEFAULT '{"dni": false, "licencia": false, "soat": false, "fotoAuto": false}'::jsonb,
  numero_yape_plin TEXT,
  metodo_cobro_preferido TEXT DEFAULT 'Yape' CHECK (metodo_cobro_preferido IN ('Yape', 'Plin')),
  saldo_billetera NUMERIC(10,2) NOT NULL DEFAULT 0.00 CHECK (saldo_billetera >= 0.00),
  calificacion NUMERIC(3,2) DEFAULT 5.00,
  total_viajes INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Compatibilidad no destructiva si la tabla public.perfiles ya existía previamente
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS apellidos TEXT;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS telefono TEXT;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS universidad TEXT;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS codigo_estudiante TEXT;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS es_admin BOOLEAN DEFAULT FALSE;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS conductor_habilitado BOOLEAN DEFAULT FALSE;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS estado_expediente TEXT DEFAULT 'incompleto';
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS motivo_rechazo TEXT;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS licencia_conducir TEXT;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS soat_vigente TEXT;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS doc_dni_url TEXT;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS doc_licencia_url TEXT;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS doc_soat_url TEXT;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS doc_auto_url TEXT;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS docs_verificados JSONB DEFAULT '{"dni": false, "licencia": false, "soat": false, "fotoAuto": false}'::jsonb;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS numero_yape_plin TEXT;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS metodo_cobro_preferido TEXT DEFAULT 'Yape';
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS saldo_billetera NUMERIC(10,2) DEFAULT 0.00;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS calificacion NUMERIC(3,2) DEFAULT 5.00;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS total_viajes INTEGER DEFAULT 0;
ALTER TABLE public.perfiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Trigger automático para crear el registro base en public.perfiles al registrarse con correo y contraseña (auth.signUp)
CREATE OR REPLACE FUNCTION public.sincronizar_nuevo_usuario_auth()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.perfiles (
    id,
    correo,
    nombres,
    apellidos,
    dni,
    telefono,
    numero_yape_plin,
    universidad,
    codigo_estudiante,
    rol_actual,
    licencia_conducir,
    soat_vigente,
    estado_expediente
  ) VALUES (
    NEW.id,
    LOWER(NEW.email),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'nombres', ''), split_part(NEW.email, '@', 1)),
    NULLIF(NEW.raw_user_meta_data->>'apellidos', ''),
    NULLIF(NEW.raw_user_meta_data->>'dni', ''),
    NULLIF(NEW.raw_user_meta_data->>'telefono', ''),
    NULLIF(NEW.raw_user_meta_data->>'telefono', ''),
    NULLIF(NEW.raw_user_meta_data->>'universidad', ''),
    NULLIF(NEW.raw_user_meta_data->>'codigo_estudiante', ''),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'rol_actual', ''), 'pasajero'),
    NULLIF(NEW.raw_user_meta_data->>'licencia_conducir', ''),
    NULLIF(NEW.raw_user_meta_data->>'soat_vigente', ''),
    'incompleto'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sincronizar_nuevo_usuario_auth ON auth.users;
CREATE TRIGGER trg_sincronizar_nuevo_usuario_auth
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.sincronizar_nuevo_usuario_auth();

-- =========================================================================
-- 3. TABLA DE VEHÍCULOS
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.vehiculos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conductor_id UUID NOT NULL REFERENCES public.perfiles(id) ON DELETE CASCADE,
  marca_modelo TEXT NOT NULL,
  anio INTEGER NOT NULL DEFAULT 2022,
  placa TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'Blanco',
  carroceria TEXT DEFAULT 'Sedán',
  capacidad_total INTEGER NOT NULL DEFAULT 4 CHECK (capacidad_total BETWEEN 1 AND 6),
  activo BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (conductor_id)
);

ALTER TABLE public.vehiculos ADD COLUMN IF NOT EXISTS carroceria TEXT DEFAULT 'Sedán';
ALTER TABLE public.vehiculos ADD COLUMN IF NOT EXISTS activo BOOLEAN DEFAULT TRUE;
ALTER TABLE public.vehiculos ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- =========================================================================
-- 4. TABLA DE VIAJES COMPARTIDOS
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.viajes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conductor_id UUID NOT NULL REFERENCES public.perfiles(id) ON DELETE CASCADE,
  conductor_nombre TEXT,
  vehiculo_resumen TEXT,
  vehiculo_placa TEXT,
  origen_nombre TEXT NOT NULL,
  origen_lat DOUBLE PRECISION NOT NULL,
  origen_lng DOUBLE PRECISION NOT NULL,
  destino_nombre TEXT NOT NULL,
  destino_lat DOUBLE PRECISION NOT NULL,
  destino_lng DOUBLE PRECISION NOT NULL,
  parada_intermedia TEXT,
  parada_lat DOUBLE PRECISION,
  parada_lng DOUBLE PRECISION,
  auto_lat_actual DOUBLE PRECISION,
  auto_lng_actual DOUBLE PRECISION,
  distancia_km NUMERIC(8,2) DEFAULT 0,
  duracion_min INTEGER DEFAULT 10,
  asientos_totales INTEGER NOT NULL DEFAULT 4 CHECK (asientos_totales BETWEEN 1 AND 6),
  asientos_disponibles INTEGER NOT NULL CHECK (asientos_disponibles >= 0),
  precio_sugerido NUMERIC(8,2) NOT NULL CHECK (precio_sugerido > 0),
  hora_salida TIMESTAMPTZ DEFAULT NOW(),
  estado TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('programado', 'activo', 'en_curso', 'completado', 'cancelado')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.viajes ADD COLUMN IF NOT EXISTS conductor_nombre TEXT;
ALTER TABLE public.viajes ADD COLUMN IF NOT EXISTS vehiculo_resumen TEXT;
ALTER TABLE public.viajes ADD COLUMN IF NOT EXISTS vehiculo_placa TEXT;
ALTER TABLE public.viajes ADD COLUMN IF NOT EXISTS parada_intermedia TEXT;
ALTER TABLE public.viajes ADD COLUMN IF NOT EXISTS parada_lat DOUBLE PRECISION;
ALTER TABLE public.viajes ADD COLUMN IF NOT EXISTS parada_lng DOUBLE PRECISION;
ALTER TABLE public.viajes ADD COLUMN IF NOT EXISTS distancia_km NUMERIC(8,2) DEFAULT 0;
ALTER TABLE public.viajes ADD COLUMN IF NOT EXISTS duracion_min INTEGER DEFAULT 10;
ALTER TABLE public.viajes ADD COLUMN IF NOT EXISTS asientos_totales INTEGER DEFAULT 4;
ALTER TABLE public.viajes ADD COLUMN IF NOT EXISTS hora_salida TIMESTAMPTZ DEFAULT NOW();

-- Trigger de seguridad en BD: Impedir publicar viaje activo si el conductor no tiene estado_expediente = 'verificado'
CREATE OR REPLACE FUNCTION public.validar_conductor_verificado()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_estado TEXT;
BEGIN
  IF NEW.conductor_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión como conductor para publicar una ruta.';
  END IF;

  SELECT estado_expediente INTO v_estado
  FROM public.perfiles
  WHERE id = NEW.conductor_id;

  IF v_estado IS DISTINCT FROM 'verificado' THEN
    RAISE EXCEPTION 'Tu expediente de conductor aún no está verificado. Completa y espera la aprobación de tus documentos.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_conductor_verificado ON public.viajes;
CREATE TRIGGER trg_validar_conductor_verificado
BEFORE INSERT ON public.viajes
FOR EACH ROW
EXECUTE FUNCTION public.validar_conductor_verificado();

-- =========================================================================
-- 5. TABLA DE RESERVAS (INTEGRADA CON MERCADO PAGO CHECKOUT PRO)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.reservas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  viaje_id UUID NOT NULL REFERENCES public.viajes(id) ON DELETE CASCADE,
  conductor_id UUID REFERENCES public.perfiles(id) ON DELETE SET NULL,
  pasajero_id UUID REFERENCES public.perfiles(id) ON DELETE SET NULL,
  punto_recogida TEXT,
  punto_bajada TEXT,
  asientos_reservados INTEGER NOT NULL DEFAULT 1 CHECK (asientos_reservados BETWEEN 1 AND 6),
  distancia_km NUMERIC(8,2) DEFAULT 0,
  monto_total NUMERIC(10,2) NOT NULL CHECK (monto_total >= 0),
  porcentaje_comision NUMERIC(5,2) NOT NULL DEFAULT 10.00,
  comision_app NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  ganancia_conductor NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  mp_preference_id TEXT,
  mp_payment_id TEXT UNIQUE,
  codigo_abordaje TEXT,
  estado_pago TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado_pago IN ('pendiente', 'aprobado', 'rechazado', 'reembolsado')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  approved_at TIMESTAMPTZ
);

ALTER TABLE public.reservas ADD COLUMN IF NOT EXISTS conductor_id UUID REFERENCES public.perfiles(id) ON DELETE SET NULL;
ALTER TABLE public.reservas ADD COLUMN IF NOT EXISTS punto_recogida TEXT;
ALTER TABLE public.reservas ADD COLUMN IF NOT EXISTS punto_bajada TEXT;
ALTER TABLE public.reservas ADD COLUMN IF NOT EXISTS asientos_reservados INTEGER DEFAULT 1;
ALTER TABLE public.reservas ADD COLUMN IF NOT EXISTS porcentaje_comision NUMERIC(5,2) DEFAULT 10.00;
ALTER TABLE public.reservas ADD COLUMN IF NOT EXISTS mp_preference_id TEXT;
ALTER TABLE public.reservas ADD COLUMN IF NOT EXISTS mp_payment_id TEXT;
ALTER TABLE public.reservas ADD COLUMN IF NOT EXISTS codigo_abordaje TEXT;
ALTER TABLE public.reservas ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

-- =========================================================================
-- 6. TABLA DE RETIROS DE BILLETERA (YAPE / PLIN)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.retiros (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conductor_id UUID NOT NULL REFERENCES public.perfiles(id) ON DELETE CASCADE,
  monto NUMERIC(10,2) NOT NULL CHECK (monto >= 10.00),
  metodo_cobro TEXT NOT NULL CHECK (metodo_cobro IN ('Yape', 'Plin')),
  telefono_destino TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'completado', 'rechazado')),
  procesado_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.retiros ADD COLUMN IF NOT EXISTS procesado_at TIMESTAMPTZ;

-- =========================================================================
-- 7. FUNCIÓN RPC TRANSACCIONAL DE LIQUIDACIÓN AUTOMÁTICA (WEBHOOK MP)
-- =========================================================================
CREATE OR REPLACE FUNCTION public.aprobar_pago_reserva_mp(
  p_reserva_id UUID,
  p_mp_payment_id TEXT,
  p_monto_pagado NUMERIC DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_reserva RECORD;
  v_viaje RECORD;
  v_porcentaje NUMERIC(5,2);
  v_monto NUMERIC(10,2);
  v_comision NUMERIC(10,2);
  v_ganancia NUMERIC(10,2);
  v_asientos INTEGER;
BEGIN
  -- Bloquear fila de reserva para garantizar idempotencia frente a reintentos de Webhook
  SELECT * INTO v_reserva
  FROM public.reservas
  WHERE id = p_reserva_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reserva % no encontrada.', p_reserva_id;
  END IF;

  -- Si ya fue aprobada anteriormente, retornar éxito sin duplicar descuento ni saldo
  IF v_reserva.estado_pago = 'aprobado' THEN
    RETURN jsonb_build_object(
      'ok', true,
      'ya_procesado', true,
      'reserva_id', v_reserva.id
    );
  END IF;

  -- Bloquear viaje asociado
  SELECT * INTO v_viaje
  FROM public.viajes
  WHERE id = v_reserva.viaje_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Viaje asociado % no existe.', v_reserva.viaje_id;
  END IF;

  v_asientos := COALESCE(v_reserva.asientos_reservados, 1);

  IF v_viaje.asientos_disponibles < v_asientos THEN
    RAISE EXCEPTION 'Asientos insuficientes en el viaje %.', v_viaje.id;
  END IF;

  -- Leer porcentaje de comisión parametrizado dinámicamente en public.configuracion
  SELECT porcentaje_comision INTO v_porcentaje
  FROM public.configuracion
  WHERE id = 1;

  v_porcentaje := COALESCE(v_porcentaje, 10.00);
  v_monto := COALESCE(p_monto_pagado, v_reserva.monto_total);
  v_comision := ROUND(v_monto * (v_porcentaje / 100.0), 2);
  v_ganancia := ROUND(v_monto - v_comision, 2);

  -- 1. Actualizar reserva a 'aprobado'
  UPDATE public.reservas
  SET estado_pago = 'aprobado',
      mp_payment_id = p_mp_payment_id,
      monto_total = v_monto,
      porcentaje_comision = v_porcentaje,
      comision_app = v_comision,
      ganancia_conductor = v_ganancia,
      conductor_id = v_viaje.conductor_id,
      approved_at = NOW()
  WHERE id = p_reserva_id;

  -- 2. Descontar asientos en public.viajes
  UPDATE public.viajes
  SET asientos_disponibles = GREATEST(0, asientos_disponibles - v_asientos)
  WHERE id = v_viaje.id;

  -- 3. Acreditar ganancia neta en saldo_billetera del conductor
  IF v_viaje.conductor_id IS NOT NULL THEN
    UPDATE public.perfiles
    SET saldo_billetera = COALESCE(saldo_billetera, 0.00) + v_ganancia,
        total_viajes = COALESCE(total_viajes, 0) + 1,
        updated_at = NOW()
    WHERE id = v_viaje.conductor_id;
  END IF;

  IF v_reserva.pasajero_id IS NOT NULL THEN
    UPDATE public.perfiles
    SET total_viajes = COALESCE(total_viajes, 0) + 1,
        updated_at = NOW()
    WHERE id = v_reserva.pasajero_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'reserva_id', p_reserva_id,
    'porcentaje_comision', v_porcentaje,
    'comision_app', v_comision,
    'ganancia_conductor', v_ganancia
  );
END;
$$;

-- RPC Transaccional para solicitar retiro descontando el saldo atómicamente
CREATE OR REPLACE FUNCTION public.solicitar_retiro_conductor(
  p_monto NUMERIC,
  p_metodo TEXT,
  p_telefono TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_saldo NUMERIC(10,2);
  v_minimo NUMERIC(10,2);
  v_retiro_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'No autenticado.';
  END IF;

  SELECT retiro_minimo INTO v_minimo FROM public.configuracion WHERE id = 1;
  v_minimo := COALESCE(v_minimo, 10.00);

  IF p_monto < v_minimo THEN
    RAISE EXCEPTION 'El monto mínimo de retiro es S/ %.', v_minimo;
  END IF;

  SELECT saldo_billetera INTO v_saldo
  FROM public.perfiles
  WHERE id = v_uid
  FOR UPDATE;

  IF COALESCE(v_saldo, 0) < p_monto THEN
    RAISE EXCEPTION 'Saldo insuficiente para realizar el retiro.';
  END IF;

  UPDATE public.perfiles
  SET saldo_billetera = saldo_billetera - p_monto,
      numero_yape_plin = p_telefono,
      metodo_cobro_preferido = p_metodo,
      updated_at = NOW()
  WHERE id = v_uid;

  INSERT INTO public.retiros (conductor_id, monto, metodo_cobro, telefono_destino, estado)
  VALUES (v_uid, p_monto, p_metodo, p_telefono, 'pendiente')
  RETURNING id INTO v_retiro_id;

  RETURN v_retiro_id;
END;
$$;

-- =========================================================================
-- 8. BUCKET DE STORAGE: documentos-conductores
-- =========================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('documentos-conductores', 'documentos-conductores', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Conductores suben sus propios documentos" ON storage.objects;
CREATE POLICY "Conductores suben sus propios documentos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'documentos-conductores');

DROP POLICY IF EXISTS "Conductores actualizan sus documentos" ON storage.objects;
CREATE POLICY "Conductores actualizan sus documentos"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'documentos-conductores');

DROP POLICY IF EXISTS "Lectura de documentos para revisión" ON storage.objects;
CREATE POLICY "Lectura de documentos para revisión"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'documentos-conductores');

-- =========================================================================
-- 9. POLÍTICAS DE SEGURIDAD ROW LEVEL SECURITY (RLS)
-- =========================================================================
ALTER TABLE public.configuracion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perfiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehiculos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.viajes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retiros ENABLE ROW LEVEL SECURITY;

-- Configuración: lectura pública para mostrar desglose transparente; edición para usuarios autenticados con rol admin
DROP POLICY IF EXISTS "Configuracion lectura general" ON public.configuracion;
CREATE POLICY "Configuracion lectura general"
ON public.configuracion FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Configuracion edicion admin" ON public.configuracion;
CREATE POLICY "Configuracion edicion admin"
ON public.configuracion FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.perfiles
    WHERE id = auth.uid() AND (rol_actual = 'admin' OR es_admin = true)
  )
);

-- Perfiles
DROP POLICY IF EXISTS "Perfiles lectura autenticados" ON public.perfiles;
CREATE POLICY "Perfiles lectura autenticados"
ON public.perfiles FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "Perfiles insercion propia" ON public.perfiles;
CREATE POLICY "Perfiles insercion propia"
ON public.perfiles FOR INSERT TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Perfiles actualizacion propia o admin" ON public.perfiles;
CREATE POLICY "Perfiles actualizacion propia o admin"
ON public.perfiles FOR UPDATE TO authenticated
USING (
  auth.uid() = id OR
  EXISTS (
    SELECT 1 FROM public.perfiles p
    WHERE p.id = auth.uid() AND (p.rol_actual = 'admin' OR p.es_admin = true)
  )
);

-- Vehículos
DROP POLICY IF EXISTS "Vehiculos lectura autenticados" ON public.vehiculos;
CREATE POLICY "Vehiculos lectura autenticados"
ON public.vehiculos FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "Vehiculos gestion propia" ON public.vehiculos;
CREATE POLICY "Vehiculos gestion propia"
ON public.vehiculos FOR ALL TO authenticated
USING (conductor_id = auth.uid())
WITH CHECK (conductor_id = auth.uid());

-- Viajes
DROP POLICY IF EXISTS "Viajes lectura autenticados" ON public.viajes;
CREATE POLICY "Viajes lectura autenticados"
ON public.viajes FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "Viajes insercion conductor propio" ON public.viajes;
CREATE POLICY "Viajes insercion conductor propio"
ON public.viajes FOR INSERT TO authenticated
WITH CHECK (conductor_id = auth.uid());

DROP POLICY IF EXISTS "Viajes actualizacion conductor propio" ON public.viajes;
CREATE POLICY "Viajes actualizacion conductor propio"
ON public.viajes FOR UPDATE TO authenticated
USING (conductor_id = auth.uid());

-- Reservas
DROP POLICY IF EXISTS "Reservas lectura involucrados" ON public.reservas;
CREATE POLICY "Reservas lectura involucrados"
ON public.reservas FOR SELECT TO authenticated
USING (
  pasajero_id = auth.uid() OR
  conductor_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM public.perfiles p
    WHERE p.id = auth.uid() AND (p.rol_actual = 'admin' OR p.es_admin = true)
  )
);

DROP POLICY IF EXISTS "Reservas insercion pasajero" ON public.reservas;
CREATE POLICY "Reservas insercion pasajero"
ON public.reservas FOR INSERT TO authenticated
WITH CHECK (pasajero_id = auth.uid());

-- Retiros
DROP POLICY IF EXISTS "Retiros lectura propio o admin" ON public.retiros;
CREATE POLICY "Retiros lectura propio o admin"
ON public.retiros FOR SELECT TO authenticated
USING (
  conductor_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM public.perfiles p
    WHERE p.id = auth.uid() AND (p.rol_actual = 'admin' OR p.es_admin = true)
  )
);

DROP POLICY IF EXISTS "Retiros insercion conductor" ON public.retiros;
CREATE POLICY "Retiros insercion conductor"
ON public.retiros FOR INSERT TO authenticated
WITH CHECK (conductor_id = auth.uid());

DROP POLICY IF EXISTS "Retiros actualizacion admin" ON public.retiros;
CREATE POLICY "Retiros actualizacion admin"
ON public.retiros FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.perfiles p
    WHERE p.id = auth.uid() AND (p.rol_actual = 'admin' OR p.es_admin = true)
  )
);

-- Publicación Realtime para actualizaciones en vivo
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.viajes;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.reservas;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.perfiles;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.configuracion;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
