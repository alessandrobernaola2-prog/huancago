import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export default {
  fetch: withSupabase({ auth: ["publishable", "secret"] }, async (req, ctx) => {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }

    try {
      const body = await req.json();
      const {
        viaje_id,
        pasajero_id,
        tarifa_haversine,
        distancia_km = 0,
        asientos = 1,
        punto_recogida = "",
        punto_bajada = "",
        return_origin = "https://huancago.vercel.app",
      } = body;

      if (!viaje_id || !pasajero_id || !tarifa_haversine) {
        return Response.json(
          { error: "Faltan parámetros obligatorios (viaje_id, pasajero_id, tarifa_haversine)." },
          { status: 400, headers: corsHeaders }
        );
      }

      const mpAccessToken = Deno.env.get("MP_ACCESS_TOKEN")?.trim();
      if (!mpAccessToken) {
        return Response.json(
          {
            error:
              "Falta configurar el secreto MP_ACCESS_TOKEN en Supabase Edge Functions.",
          },
          { status: 500, headers: corsHeaders }
        );
      }

      const cantAsientos = Math.max(1, Number(asientos || 1));
      const precioUnitario = Number(Number(tarifa_haversine).toFixed(2));
      const montoTotal = Number((precioUnitario * cantAsientos).toFixed(2));

      // 1. Verificar viaje y asientos disponibles
      const { data: viaje, error: errViaje } = await ctx.supabaseAdmin
        .from("viajes")
        .select("*")
        .eq("id", viaje_id)
        .single();

      if (errViaje || !viaje) {
        return Response.json(
          { error: "El viaje seleccionado ya no se encuentra disponible." },
          { status: 404, headers: corsHeaders }
        );
      }

      if (viaje.estado !== "activo" || Number(viaje.asientos_disponibles) < cantAsientos) {
        return Response.json(
          { error: "No quedan suficientes asientos disponibles en este vehículo." },
          { status: 409, headers: corsHeaders }
        );
      }

      // 2. Consultar porcentaje_comision dinámico desde public.configuracion
      const { data: cfg } = await ctx.supabaseAdmin
        .from("configuracion")
        .select("porcentaje_comision")
        .eq("id", 1)
        .maybeSingle();

      const porcentajeComision = Number(cfg?.porcentaje_comision ?? 10.0);
      const comisionApp = Number(((montoTotal * porcentajeComision) / 100).toFixed(2));
      const gananciaConductor = Number((montoTotal - comisionApp).toFixed(2));
      const codigoAbordaje = String(Math.floor(1000 + Math.random() * 9000));

      // 3. Crear reserva pendiente en public.reservas
      const { data: reserva, error: errReserva } = await ctx.supabaseAdmin
        .from("reservas")
        .insert([
          {
            viaje_id,
            conductor_id: viaje.conductor_id,
            pasajero_id,
            punto_recogida: punto_recogida || viaje.origen_nombre,
            punto_bajada: punto_bajada || viaje.destino_nombre,
            asientos_reservados: cantAsientos,
            distancia_km: Number(distancia_km || 0),
            monto_total: montoTotal,
            porcentaje_comision: porcentajeComision,
            comision_app: comisionApp,
            ganancia_conductor: gananciaConductor,
            codigo_abordaje: codigoAbordaje,
            estado_pago: "pendiente",
          },
        ])
        .select("id")
        .single();

      if (errReserva || !reserva) {
        return Response.json(
          { error: `No se pudo registrar la reserva preliminar: ${errReserva?.message || ""}` },
          { status: 500, headers: corsHeaders }
        );
      }

      // 4. Construir preferencia en Mercado Pago Checkout Pro
      const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
      const webhookUrl = supabaseUrl.startsWith("https://")
        ? `${supabaseUrl}/functions/v1/webhook-mercadopago`
        : undefined;

      const origenLimpio = String(return_origin).replace(/\/$/, "");
      const esHttpsPublico =
        origenLimpio.startsWith("https://") &&
        !origenLimpio.includes("localhost") &&
        !origenLimpio.includes("127.0.0.1");

      const preferenciaPayload: Record<string, unknown> = {
        items: [
          {
            id: String(viaje_id),
            title: `HuancaGo - Ruta hacia ${viaje.destino_nombre}`,
            description: `Reserva de ${cantAsientos} asiento(s) compartido(s) (${distancia_km} km)`,
            category_id: "services",
            quantity: cantAsientos,
            currency_id: "PEN",
            unit_price: precioUnitario,
          },
        ],
        external_reference: String(reserva.id),
        metadata: {
          reserva_id: reserva.id,
          viaje_id,
          pasajero_id,
          asientos: cantAsientos,
          distancia_km: Number(distancia_km || 0),
        },
        back_urls: {
          success: `${origenLimpio}/pago/exito?reserva_id=${reserva.id}&viaje_id=${viaje_id}`,
          pending: `${origenLimpio}/pago/pendiente?reserva_id=${reserva.id}&viaje_id=${viaje_id}`,
          failure: `${origenLimpio}/pago/error?reserva_id=${reserva.id}&viaje_id=${viaje_id}`,
        },
        statement_descriptor: "HUANCAGO",
      };

      // Mercado Pago solo permite auto_return con URLs públicas HTTPS
      if (esHttpsPublico) {
        preferenciaPayload.auto_return = "approved";
      }

      if (webhookUrl) {
        preferenciaPayload.notification_url = webhookUrl;
      }

      const mpResp = await fetch("https://api.mercadopago.com/checkout/preferences", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${mpAccessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(preferenciaPayload),
      });

      const mpData = await mpResp.json();

      if (!mpResp.ok || !mpData?.init_point) {
        console.error("Error Mercado Pago Preferences:", JSON.stringify(mpData));
        return Response.json(
          {
            error:
              mpData?.message ||
              "Mercado Pago rechazó la creación de la preferencia. Verifica MP_ACCESS_TOKEN.",
            detalle: mpData,
          },
          { status: 400, headers: corsHeaders }
        );
      }

      // Vincular ID de preferencia a la reserva pendiente
      await ctx.supabaseAdmin
        .from("reservas")
        .update({ mp_preference_id: mpData.id })
        .eq("id", reserva.id);

      return Response.json(
        {
          reserva_id: reserva.id,
          preference_id: mpData.id,
          init_point: mpData.init_point,
          production_init_point: mpData.init_point,
          sandbox_init_point: mpData.sandbox_init_point || mpData.init_point,
        },
        { status: 200, headers: corsHeaders }
      );
    } catch (err) {
      console.error("Excepción interna crear-preferencia-mp:", err);
      return Response.json(
        { error: err instanceof Error ? err.message : "Error interno al crear preferencia MP" },
        { status: 500, headers: corsHeaders }
      );
    }
  }),
};