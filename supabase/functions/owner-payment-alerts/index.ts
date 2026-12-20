import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const VAPID_PUBLIC_KEY = "BLXUj2V4zSRMECgCKKJABWPyMNj3MdVgmgdnA_8IrKJtiK2fAkXsvyPHClKaE79fDpGO87ctJNa9_b2vfzEksdg";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  throw new Error("Supabase Edge Function service credentials are missing.");
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type AlertRecipient = {
  push_subscription_id: string;
  endpoint: string;
  p256dh: string;
  auth_key: string;
  mess_name: string;
  plan_name: string;
};

// Called by the database trigger (through pg_net) when a student sends a payment request.
// The caller proves itself with the same Vault-backed secret the meal reminders use; the
// function only ever notifies the owner of the mess that the subscription belongs to.
Deno.serve(async (request: Request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const cronSecret = request.headers.get("x-cron-secret") ?? "";
  if (!cronSecret) return new Response("Unauthorized", { status: 401 });

  const { data: authorized, error: authError } = await supabase.rpc(
    "validate_meal_reminder_cron_secret",
    { p_secret: cronSecret },
  );
  if (authError || authorized !== true) {
    return new Response("Unauthorized", { status: 401 });
  }

  let subscriptionId: unknown;
  try {
    const body = await request.json();
    subscriptionId = body?.subscription_id;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (typeof subscriptionId !== "string" || !UUID_PATTERN.test(subscriptionId)) {
    return Response.json({ error: "Invalid subscription id." }, { status: 400 });
  }

  const { data: privateKey, error: keyError } = await supabase.rpc(
    "get_meal_reminder_vapid_private_key",
  );
  if (keyError || !privateKey) {
    console.error("VAPID private key is unavailable:", keyError?.message);
    return Response.json({ error: "Push signing is not configured." }, { status: 503 });
  }

  webpush.setVapidDetails(
    "https://github.com/sanketNdaPrep/Hostel-Mess-Platform",
    VAPID_PUBLIC_KEY,
    privateKey,
  );

  const { data: recipients, error: recipientError } = await supabase.rpc(
    "get_owner_payment_alert_recipients",
    { p_subscription_id: subscriptionId },
  );
  if (recipientError) {
    console.error("Unable to load alert recipients:", recipientError.message);
    return Response.json({ error: "Could not load alert recipients." }, { status: 500 });
  }

  let sent = 0;
  let failed = 0;

  for (const recipient of (recipients ?? []) as AlertRecipient[]) {
    // The student's name is not sent: the alert only says that a request is waiting.
    const payload = JSON.stringify({
      title: "New payment request",
      body: `A student requested "${recipient.plan_name}" at ${recipient.mess_name}. Check your UPI app, then confirm or reject it in Payments.`,
      url: "/owner-dashboard#payments",
      // One notification per request: a repeat for the same request replaces the earlier one.
      tag: `payment-request-${subscriptionId}`,
    });

    try {
      await webpush.sendNotification(
        {
          endpoint: recipient.endpoint,
          keys: { p256dh: recipient.p256dh, auth: recipient.auth_key },
        },
        payload,
        { TTL: 86400, urgency: "high" },
      );
      sent += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const statusCode = (error as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await supabase.from("push_subscriptions").delete()
          .eq("id", recipient.push_subscription_id);
      }
      failed += 1;
      console.error("Owner payment alert failed:", {
        subscriptionId: recipient.push_subscription_id,
        statusCode,
        message,
      });
    }
  }

  return Response.json({ checked: recipients?.length ?? 0, sent, failed });
});
