import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// RF-05: Edge Function para crear preferencia de Checkout Pro en MercadoPago (Viaje Compartido)
export default {
  fetch: withSupabase({ auth: ["publishable", "secret"] }, async (req) => {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }

    try {
      const {
        viaje_id,
        pasajero_id,
        asientos = 1,
        distancia_km = 3.5,
        monto_total,
        descripcion = "Asiento compartido HuancaGo Share",
        origen_url = "https://huancago.vercel.app",
      } = await req.json();

      const mpAccessToken = Deno.env.get("MP_ACCESS_TOKEN");
      if (!mpAccessToken) {
        return Response.json(
          {
            error: "Configura MP_ACCESS_TOKEN en Supabase Secrets para usar Checkout Pro en vivo.",
          },
          { status: 400, headers: corsHeaders }
        );
      }

      const preferencia = {
        items: [
          {
            title: descripcion,
            quantity: 1,
            currency_id: "PEN",
            unit_price: Number(monto_total),
          },
        ],
        external_reference: JSON.stringify({
          viaje_id,
          pasajero_id,
          asientos,
          distancia_km,
        }),
        back_urls: {
          success: `${origen_url}/pasajero/viaje-activo`,
          failure: `${origen_url}/pasajero/inicio`,
          pending: `${origen_url}/pasajero/viaje-activo`,
        },
        auto_return: "approved",
      };

      const mpResp = await fetch("https://api.mercadopago.com/checkout/preferences", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${mpAccessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(preferencia),
      });

      const mpData = await mpResp.json();
      return Response.json(
        {
          id: mpData.id,
          init_point: mpData.init_point,
          sandbox_init_point: mpData.sandbox_init_point,
        },
        { headers: corsHeaders }
      );
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : "Error interno" },
        { status: 500, headers: corsHeaders }
      );
    }
  }),
};
