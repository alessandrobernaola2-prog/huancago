import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

/**
 * Edge Function: webhook-mercadopago
 * Procesa notificaciones Webhook / IPN de Mercado Pago y validaciones de retorno seguro:
 * - Verifica en la API de Mercado Pago que status === 'approved'
 * - Actualiza public.reservas a 'aprobado' (idempotente)
 * - Descuenta asientos en public.viajes
 * - Consulta porcentaje_comision en public.configuracion y acredita el % restante en saldo_billetera del conductor
 */
export default {
  fetch: withSupabase({ auth: ["publishable", "secret"] }, async (req, ctx) => {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }

    try {
      const url = new URL(req.url);
      let body: Record<string, unknown> = {};
      if (req.method === "POST") {
        try {
          body = await req.json();
        } catch {
          body = {};
        }
      }

      const dataObj = (body?.data as Record<string, unknown>) || {};
      const paymentId =
        dataObj?.id ||
        body?.payment_id ||
        url.searchParams.get("data.id") ||
        (url.searchParams.get("topic") === "payment" ? url.searchParams.get("id") : null) ||
        (body?.type === "payment" ? body?.id : null);

      const topic =
        body?.type ||
        body?.topic ||
        url.searchParams.get("type") ||
        url.searchParams.get("topic") ||
        (body?.action === "verify_return" ? "payment" : null);

      if (!paymentId || (topic && topic !== "payment" && !String(topic).startsWith("payment"))) {
        return Response.json({ received: true, ignored: true }, { headers: corsHeaders });
      }

      const mpAccessToken = Deno.env.get("MP_ACCESS_TOKEN");
      if (!mpAccessToken) {
        return Response.json(
          { error: "MP_ACCESS_TOKEN no configurado en el servidor." },
          { status: 500, headers: corsHeaders }
        );
      }

      // Consultar el estado auténtico del pago directamente en Mercado Pago
      const pagoResp = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
        headers: {
          Authorization: `Bearer ${mpAccessToken}`,
          "Content-Type": "application/json",
        },
      });

      if (!pagoResp.ok) {
        return Response.json(
          { error: "No se pudo verificar el pago con Mercado Pago." },
          { status: 502, headers: corsHeaders }
        );
      }

      const pago = await pagoResp.json();
      const reservaId =
        pago?.external_reference || pago?.metadata?.reserva_id || body?.reserva_id;

      if (!reservaId) {
        return Response.json(
          { received: true, warning: "Pago sin external_reference de reserva." },
          { headers: corsHeaders }
        );
      }

      if (pago.status === "rejected" || pago.status === "cancelled") {
        await ctx.supabaseAdmin
          .from("reservas")
          .update({
            estado_pago: "rechazado",
            mp_payment_id: String(paymentId),
          })
          .eq("id", reservaId)
          .neq("estado_pago", "aprobado");

        return Response.json(
          { ok: true, status: pago.status, reserva_id: reservaId },
          { headers: corsHeaders }
        );
      }

      if (pago.status !== "approved") {
        return Response.json(
          { ok: true, status: pago.status, reserva_id: reservaId },
          { headers: corsHeaders }
        );
      }

      // Ejecutar liquidación atómica vía RPC en PostgreSQL
      const { data: rpcResult, error: rpcError } = await ctx.supabaseAdmin.rpc(
        "aprobar_pago_reserva_mp",
        {
          p_reserva_id: reservaId,
          p_mp_payment_id: String(paymentId),
          p_monto_pagado: Number(pago.transaction_amount),
        }
      );

      if (!rpcError) {
        return Response.json(
          { ok: true, status: "approved", detalle: rpcResult },
          { headers: corsHeaders }
        );
      }

      // Respaldo transaccional explícito si la función RPC aún no fue desplegada en la BD
      const { data: reservaActual } = await ctx.supabaseAdmin
        .from("reservas")
        .select("*")
        .eq("id", reservaId)
        .maybeSingle();

      if (!reservaActual) {
        return Response.json(
          { error: "Reserva no encontrada en base de datos." },
          { status: 404, headers: corsHeaders }
        );
      }

      if (reservaActual.estado_pago === "aprobado") {
        return Response.json(
          { ok: true, status: "approved", ya_procesado: true },
          { headers: corsHeaders }
        );
      }

      const { data: cfg } = await ctx.supabaseAdmin
        .from("configuracion")
        .select("porcentaje_comision")
        .eq("id", 1)
        .maybeSingle();

      const porcentaje = Number(cfg?.porcentaje_comision ?? 10.0);
      const montoTotal = Number(pago.transaction_amount || reservaActual.monto_total);
      const comisionApp = Number(((montoTotal * porcentaje) / 100).toFixed(2));
      const gananciaConductor = Number((montoTotal - comisionApp).toFixed(2));
      const asientosDescontar = Math.max(1, Number(reservaActual.asientos_reservados || 1));

      const { data: viaje } = await ctx.supabaseAdmin
        .from("viajes")
        .select("id, conductor_id, asientos_disponibles")
        .eq("id", reservaActual.viaje_id)
        .single();

      // 1. Marcar reserva aprobada
      await ctx.supabaseAdmin
        .from("reservas")
        .update({
          estado_pago: "aprobado",
          mp_payment_id: String(paymentId),
          monto_total: montoTotal,
          porcentaje_comision: porcentaje,
          comision_app: comisionApp,
          ganancia_conductor: gananciaConductor,
          conductor_id: viaje?.conductor_id || reservaActual.conductor_id,
          approved_at: new Date().toISOString(),
        })
        .eq("id", reservaId);

      // 2. Descontar asiento(s) del viaje activo
      if (viaje) {
        const restantes = Math.max(0, Number(viaje.asientos_disponibles) - asientosDescontar);
        await ctx.supabaseAdmin
          .from("viajes")
          .update({ asientos_disponibles: restantes })
          .eq("id", viaje.id);

        // 3. Acreditar ganancia neta en saldo_billetera del conductor
        if (viaje.conductor_id) {
          const { data: chofer } = await ctx.supabaseAdmin
            .from("perfiles")
            .select("saldo_billetera, total_viajes")
            .eq("id", viaje.conductor_id)
            .maybeSingle();

          if (chofer) {
            await ctx.supabaseAdmin
              .from("perfiles")
              .update({
                saldo_billetera: Number(
                  (Number(chofer.saldo_billetera || 0) + gananciaConductor).toFixed(2)
                ),
                total_viajes: Number(chofer.total_viajes || 0) + 1,
              })
              .eq("id", viaje.conductor_id);
          }
        }
      }

      return Response.json(
        {
          ok: true,
          status: "approved",
          reserva_id: reservaId,
          porcentaje_comision: porcentaje,
          comision_app: comisionApp,
          ganancia_conductor: gananciaConductor,
        },
        { headers: corsHeaders }
      );
    } catch (err) {
      return Response.json(
        { error: err instanceof Error ? err.message : "Error procesando webhook Mercado Pago" },
        { status: 500, headers: corsHeaders }
      );
    }
  }),
};
