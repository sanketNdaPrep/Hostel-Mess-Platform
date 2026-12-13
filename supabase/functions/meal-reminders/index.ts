import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const VAPID_PUBLIC_KEY = "BLXUj2V4zSRMECgCKKJABWPyMNj3MdVgmgdnA_8IrKJtiK2fAkXsvyPHClKaE79fDpGO87ctJNa9_b2vfzEksdg";

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  throw new Error("Supabase Edge Function service credentials are missing.");
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type ReminderRecipient = {
  ledger_event_id: string;
  student_id: string;
  meal_type: string;
  cutoff_time: string;
  push_subscription_id: string;
  endpoint: string;
  p256dh: string;
  auth_key: string;
  mess_name: string;
};

function getIstDateAndTime(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  const year = part("year");
  const month = part("month");
  const day = part("day");
  const hour = part("hour");
  const minute = part("minute");
  if (!year || !month || !day || !hour || !minute) {
    throw new Error("Unable to determine the current Asia/Kolkata time.");
  }
  return {
    date: `${year}-${month}-${day}`,
    time: `${hour}:${minute}:00`,
  };
}

function mealLabel(value: string) {
  const normalized = value.toLowerCase();
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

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

  const { date, time } = getIstDateAndTime();
  const { data: recipients, error: recipientError } = await supabase.rpc(
    "get_due_meal_reminder_recipients",
    {
      p_meal_date: date,
      p_current_time: time,
      p_window_minutes: 10,
    },
  );

  if (recipientError) {
    console.error("Unable to load reminder recipients:", recipientError.message);
    return Response.json({ error: "Could not load reminder recipients." }, { status: 500 });
  }

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const recipient of (recipients ?? []) as ReminderRecipient[]) {
    const { data: deliveryId, error: claimError } = await supabase.rpc(
      "claim_meal_reminder_delivery",
      {
        p_ledger_event_id: recipient.ledger_event_id,
        p_push_subscription_id: recipient.push_subscription_id,
      },
    );

    if (claimError) {
      failed += 1;
      console.error("Unable to claim reminder delivery:", claimError.message);
      continue;
    }
    if (!deliveryId) {
      skipped += 1;
      continue;
    }

    const meal = mealLabel(recipient.meal_type);
    const payload = JSON.stringify({
      title: `${meal} cutoff reminder`,
      body: `Your ${meal.toLowerCase()} pause window closes in about two hours. Pause it in your Meal Ledger if you will not be eating.`,
      url: "/student-dashboard",
      tag: `meal-cutoff-${recipient.ledger_event_id}`,
    });

    try {
      await webpush.sendNotification(
        {
          endpoint: recipient.endpoint,
          keys: { p256dh: recipient.p256dh, auth: recipient.auth_key },
        },
        payload,
        { TTL: 3600, urgency: "normal" },
      );
      await supabase.rpc("mark_meal_reminder_delivery", {
        p_delivery_id: deliveryId,
        p_success: true,
        p_error: null,
      });
      sent += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const statusCode = (error as { statusCode?: number })?.statusCode;
      await supabase.rpc("mark_meal_reminder_delivery", {
        p_delivery_id: deliveryId,
        p_success: false,
        p_error: message,
      });
      if (statusCode === 404 || statusCode === 410) {
        await supabase.from("push_subscriptions").delete()
          .eq("id", recipient.push_subscription_id);
      }
      failed += 1;
      console.error("Push delivery failed:", {
        subscriptionId: recipient.push_subscription_id,
        statusCode,
        message,
      });
    }
  }

  return Response.json({
    date,
    checked: recipients?.length ?? 0,
    sent,
    failed,
    skipped,
  });
});
