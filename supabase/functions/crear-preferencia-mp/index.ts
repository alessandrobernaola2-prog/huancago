import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Caché en memoria del contenedor Edge para verificar la cuenta vendedora en 0 ms tras la primera llamada
let sellerCache: { tokenPrefix: string; isTestUser: boolean; email: string; id: number } | null =
  null;

async function verificarCuentaVendedoraMP(mpAccessToken: string) {
  const prefix = mpAccessToken.slice(0, 24);
  if (sellerCache && sellerCache.tokenPrefix === prefix) {
    return sellerCache;
  }

  try {
    const resp = await fetch("https://api.mercadopago.com/users/me", {
      headers: { Authorization: `Bearer ${mpAccessToken}` },
    });
    if (resp.ok) {
      const data = await resp.json();
      const tags: string[] = Array.isArray(data?.tags) ? data.tags : [];
      sellerCache = {
        tokenPrefix: prefix,
        isTestUser: mpAccessToken.startsWith("TEST-") || tags.includes("test_user"),
        email: String(data?.email || ""),
        id: Number(data?.id || 0),
      };
      return sellerCache;
    }
  } catch {
    // Continuar sin bloquear si /users/me tarda
  }
  return null;
}

/**
 * Edge Function Optimizada: crear-preferencia-mp
 * - Soporta petición ligera { action: "warmup" } para eliminar el cold-start antes del clic de pago.
 * - Ejecuta en paralelo (Promise.all) la lectura de viaje, comisión y creación de preferencia en Mercado Pago,
 *   reduciendo la latencia de 5 viajes secuenciales a 1 etapa paralela + 1 INSERT único.
 * - Preparada para pagos 100% reales en Producción (PEN - Tarjetas y Yape).
 */
export default {
  fetch: withSupabase({ auth: ["publishable", "secret"] }, async (req, ctx) => {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }

    try {
      const body = await req.json().catch(() => ({}));

      const mpAccessToken = Deno.env.get("MP_ACCESS_TOKEN")?.trim();

      // Petición de precalentamiento enviada automáticamente al abrir el mapa
      if (body?.action === "warmup") {
        if (mpAccessToken) {
          verificarCuentaVendedoraMP(mpAccessToken).catch(() => {});
        }
        return Response.json({ warm: true }, { status: 200, headers: corsHeaders });
      }

      const {
        viaje_id,
        destino_nombre = "Destino Universitario",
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

      if (!mpAccessToken) {
        return Response.json(
          {
            error:
              "Falta configurar MP_ACCESS_TOKEN en Supabase Edge Functions (supabase secrets set MP_ACCESS_TOKEN=...).",
          },
          { status: 500, headers: corsHeaders }
        );
      }

      const cantAsientos = Math.max(1, Number(asientos || 1));
      const precioUnitario = Number(Number(tarifa_haversine).toFixed(2));
      const montoTotal = Number((precioUnitario * cantAsientos).toFixed(2));

      // Generar el UUID de reserva y código PIN en memoria (0 ms) para paralelizar Mercado Pago y Base de Datos
      const reservaId = crypto.randomUUID();
      const codigoAbordaje = String(Math.floor(1000 + Math.random() * 9000));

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
            title: `HuancaGo - Ruta hacia ${punto_bajada || destino_nombre}`,
            description: `Reserva de ${cantAsientos} asiento(s) compartido(s) (${distancia_km} km)`,
            category_id: "transport",
            quantity: cantAsientos,
            currency_id: "PEN",
            unit_price: precioUnitario,
          },
        ],
        external_reference: reservaId,
        metadata: {
          reserva_id: reservaId,
          viaje_id,
          pasajero_id,
          asientos: cantAsientos,
          distancia_km: Number(distancia_km || 0),
        },
        // Aprobación instantánea para pagos reales con Yape y Tarjetas (evita estados intermedios lentos)
        binary_mode: true,
        payment_methods: {
          installments: 1,
        },
        back_urls: {
          success: `${origenLimpio}/pago/exito?reserva_id=${reservaId}&viaje_id=${viaje_id}`,
          pending: `${origenLimpio}/pago/pendiente?reserva_id=${reservaId}&viaje_id=${viaje_id}`,
          failure: `${origenLimpio}/pago/error?reserva_id=${reservaId}&viaje_id=${viaje_id}`,
        },
        statement_descriptor: "HUANCAGO",
      };

      if (esHttpsPublico) {
        preferenciaPayload.auto_return = "approved";
      }

      if (webhookUrl) {
        preferenciaPayload.notification_url = webhookUrl;
      }

      // EJECUCIÓN EN PARALELO: Consulta de viaje + Comisión + Cuenta MP + Creación de Preferencia MP
      const [viajeRes, cfgRes, infoSeller, mpResp] = await Promise.all([
        ctx.supabaseAdmin
          .from("viajes")
          .select("id, conductor_id, estado, asientos_disponibles, origen_nombre, destino_nombre")
          .eq("id", viaje_id)
          .single(),
        ctx.supabaseAdmin
          .from("configuracion")
          .select("porcentaje_comision")
          .eq("id", 1)
          .maybeSingle(),
        verificarCuentaVendedoraMP(mpAccessToken),
        fetch("https://api.mercadopago.com/checkout/preferences", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${mpAccessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(preferenciaPayload),
        }),
      ]);

      if (infoSeller?.isTestUser) {
        return Response.json(
          {
            error:
              "Tu MP_ACCESS_TOKEN actual es de PRUEBA (Test). Para hacer pagos reales con Yape o tarjetas, entra a Mercado Pago Developers -> Credenciales de producción, copia el Access Token de Producción y actualízalo con: supabase secrets set MP_ACCESS_TOKEN=...",
          },
          { status: 400, headers: corsHeaders }
        );
      }

      const viaje = viajeRes.data;
      if (viajeRes.error || !viaje) {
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

      const mpData = await mpResp.json();

      if (!mpResp.ok || !mpData?.init_point) {
        return Response.json(
          {
            error:
              mpData?.message ||
              "Mercado Pago rechazó la preferencia. Verifica que tus Credenciales de Producción estén activas.",
            detalle: mpData,
          },
          { status: 400, headers: corsHeaders }
        );
      }

      const porcentajeComision = Number(cfgRes.data?.porcentaje_comision ?? 10.0);
      const comisionApp = Number(((montoTotal * porcentajeComision) / 100).toFixed(2));
      const gananciaConductor = Number((montoTotal - comisionApp).toFixed(2));

      // Único INSERT en public.reservas (incluye mp_preference_id de una sola vez)
      const { error: errReserva } = await ctx.supabaseAdmin.from("reservas").insert([
        {
          id: reservaId,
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
          mp_preference_id: mpData.id,
          codigo_abordaje: codigoAbordaje,
          estado_pago: "pendiente",
        },
      ]);

      if (errReserva) {
        return Response.json(
          { error: `No se pudo registrar la reserva: ${errReserva.message}` },
          { status: 500, headers: corsHeaders }
        );
      }

      // Siempre usar init_point oficial de producción para pagos reales
      return Response.json(
        {
          reserva_id: reservaId,
          preference_id: mpData.id,
          init_point: mpData.init_point,
        },
        { status: 200, headers: corsHeaders }
      );
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : "Error interno al crear preferencia MP" },
        { status: 500, headers: corsHeaders }
      );
    }
  }),
};
