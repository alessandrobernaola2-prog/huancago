-- =========================================================================
-- HUANCAGO - ESQUEMA DE BASE DE DATOS Y FUNCIONES TRANSACCIONALES (SUPABASE)
-- Carpooling compartido estilo UberX Share para Huancayo
-- =========================================================================

-- 1. Tabla de Perfiles (Pasajeros y Conductores)
CREATE TABLE IF NOT EXISTS public.perfiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  correo TEXT UNIQUE NOT NULL,
  dni TEXT,
  nombres TEXT NOT NULL,
  apellidos TEXT,
  telefono TEXT,
  universidad TEXT DEFAULT 'Universidad Continental',
  codigo_estudiante TEXT,
  rol_actual TEXT DEFAULT 'pasajero' CHECK (rol_actual IN ('pasajero', 'conductor', 'admin')),
  conductor_habilitado BOOLEAN DEFAULT FALSE,
  licencia_conducir TEXT,
  soat_vigente TEXT,
  numero_yape_plin TEXT,
  saldo_billetera NUMERIC(10,2) DEFAULT 0.00,
  calificacion NUMERIC(3,2) DEFAULT 5.00,
  total_viajes INTEGER DEFAULT 0,
  docs_verificados JSONB DEFAULT '{"dni": false, "licencia": false, "soat": false, "fotoAuto": false}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tabla de Vehículos
CREATE TABLE IF NOT EXISTS public.vehiculos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conductor_id UUID REFERENCES public.perfiles(id) ON DELETE CASCADE,
  marca_modelo TEXT NOT NULL,
  anio INTEGER DEFAULT 2022,
  placa TEXT NOT NULL,
  color TEXT DEFAULT 'Blanco',
  carroceria TEXT DEFAULT 'Sedán / SUV',
  capacidad_total INTEGER DEFAULT 4 CHECK (capacidad_total BETWEEN 1 AND 6),
  activo BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabla de Viajes Compartidos (Rutas en vivo y programadas)
CREATE TABLE IF NOT EXISTS public.viajes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conductor_id UUID REFERENCES public.perfiles(id) ON DELETE SET NULL,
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
  auto_lat_actual DOUBLE PRECISION,
  auto_lng_actual DOUBLE PRECISION,
  distancia_km NUMERIC(8,2) DEFAULT 0,
  duracion_min INTEGER DEFAULT 10,
  asientos_totales INTEGER DEFAULT 4,
  asientos_disponibles INTEGER NOT NULL CHECK (asientos_disponibles >= 0),
  precio_sugerido NUMERIC(8,2) NOT NULL,
  hora_salida TIMESTAMPTZ DEFAULT NOW(),
  estado TEXT DEFAULT 'activo' CHECK (estado IN ('programado', 'activo', 'en_curso', 'completado', 'cancelado')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Tabla de Reservas de Asientos (Carpooling)
CREATE TABLE IF NOT EXISTS public.reservas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  viaje_id UUID REFERENCES public.viajes(id) ON DELETE CASCADE,
  conductor_id UUID REFERENCES public.perfiles(id) ON DELETE SET NULL,
  pasajero_id UUID REFERENCES public.perfiles(id) ON DELETE SET NULL,
  pasajero_nombre TEXT,
  punto_recogida TEXT,
  punto_bajada TEXT,
  asientos_reservados INTEGER DEFAULT 1 CHECK (asientos_reservados BETWEEN 1 AND 4),
  distancia_km NUMERIC(8,2) DEFAULT 0,
  monto_total NUMERIC(10,2) NOT NULL,
  comision_app NUMERIC(10,2) NOT NULL,
  ganancia_conductor NUMERIC(10,2) NOT NULL,
  metodo_pago TEXT DEFAULT 'Yape / Wallet',
  codigo_abordaje TEXT,
  estado_pago TEXT DEFAULT 'aprobado' CHECK (estado_pago IN ('pendiente', 'aprobado', 'reembolsado')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tabla de Retiros (Liquidaciones Yape / Plin)
CREATE TABLE IF NOT EXISTS public.retiros (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conductor_id UUID REFERENCES public.perfiles(id) ON DELETE SET NULL,
  monto NUMERIC(10,2) NOT NULL CHECK (monto >= 10.00),
  metodo_cobro TEXT NOT NULL CHECK (metodo_cobro IN ('Yape', 'Plin')),
  telefono_destino TEXT NOT NULL,
  estado TEXT DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'completado', 'rechazado')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Función RPC Transaccional: Reservar asientos compartidos y acreditar 90% al conductor
CREATE OR REPLACE FUNCTION public.procesar_pago_reserva(
  p_viaje_id UUID,
  p_pasajero_id UUID,
  p_distancia_km NUMERIC,
  p_monto_total NUMERIC,
  p_asientos INTEGER DEFAULT 1
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_viaje RECORD;
  v_comision NUMERIC(10,2);
  v_ganancia NUMERIC(10,2);
  v_reserva_id UUID;
BEGIN
  SELECT * INTO v_viaje FROM public.viajes WHERE id = p_viaje_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'El viaje seleccionado no existe.';
  END IF;

  IF v_viaje.asientos_disponibles < p_asientos THEN
    RAISE EXCEPTION 'No quedan suficientes asientos libres en este vehículo.';
  END IF;

  v_comision := ROUND(p_monto_total * 0.10, 2);
  v_ganancia := ROUND(p_monto_total - v_comision, 2);

  UPDATE public.viajes
  SET asientos_disponibles = asientos_disponibles - p_asientos
  WHERE id = p_viaje_id;

  INSERT INTO public.reservas (
    viaje_id, conductor_id, pasajero_id, asientos_reservados,
    distancia_km, monto_total, comision_app, ganancia_conductor, estado_pago
  ) VALUES (
    p_viaje_id, v_viaje.conductor_id, p_pasajero_id, p_asientos,
    p_distancia_km, p_monto_total, v_comision, v_ganancia, 'aprobado'
  ) RETURNING id INTO v_reserva_id;

  IF v_viaje.conductor_id IS NOT NULL THEN
    UPDATE public.perfiles
    SET saldo_billetera = COALESCE(saldo_billetera, 0) + v_ganancia,
        total_viajes = COALESCE(total_viajes, 0) + 1
    WHERE id = v_viaje.conductor_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'reserva_id', v_reserva_id,
    'ganancia_conductor', v_ganancia,
    'comision_app', v_comision
  );
END;
$$;
