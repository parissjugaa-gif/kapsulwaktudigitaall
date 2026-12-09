/*
notify-opening — scheduled edge function.

Runs on a schedule (pg_cron hits the function's HTTP endpoint each hour, or can
be invoked manually by an admin). For every capsule whose opening moment has
arrived (within the last 24h window) it sends ONE notification per consenting
participant per channel, using the notification_logs table's idempotency_key
for duplicate-send prevention. Delivery failures are recorded with the error,
never simulated as success. Requires RESEND_API_KEY (email) and optionally
WHATSAPP_TOKEN + WHATSAPP_PHONE_ID (WhatsApp). If credentials are missing the
attempt is logged as failed with a clear error message.
*/

import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

const APP_URL = Deno.env.get('APP_URL') ?? 'https://five-years-from-now.app';

const EMAIL_TEMPLATE = (name: string, link: string) => `<!doctype html>
<html><body style="margin:0;padding:0;background:#080D18;font-family:Georgia,serif;">
  <div style="max-width:560px;margin:0 auto;padding:48px 32px;color:#F1EBDD;">
    <p style="font-size:11px;letter-spacing:0.28em;color:#8D7651;text-transform:uppercase;margin:0 0 32px;">Five Years From Now</p>
    <h1 style="font-size:28px;font-weight:400;color:#F1EBDD;margin:0 0 24px;">Your past is waiting to meet you.</h1>
    <div style="font-size:16px;line-height:1.8;color:#A6ADBA;">
      <p>Dear ${name},</p>
      <p>Five years ago, you left a message for yourself.</p>
      <p>You wrote about your dreams, your fears, your hopes, and the person you wanted to become.</p>
      <p>You didn't know what the next five years would bring.</p>
      <p>But time has passed.</p>
      <p style="color:#F1EBDD;">Today, your letter is ready.</p>
      <p>Return to the place where your past self left you a message.</p>
      <p>Open your time capsule. Look how far you've come.</p>
    </div>
    <a href="${link}" style="display:inline-block;margin-top:32px;background:#C5A46D;color:#080D18;padding:14px 32px;text-decoration:none;font-family:Arial,sans-serif;font-size:13px;letter-spacing:0.18em;text-transform:uppercase;font-weight:bold;">Open Your Capsule</a>
    <p style="margin-top:40px;font-size:13px;color:#8D7651;letter-spacing:0.1em;">FIVE YEARS FROM NOW.<br/>Your past is waiting.</p>
  </div>
</body></html>`;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Optional manual trigger with a specific capsule, otherwise process all due capsules.
    let capsuleFilter: string | null = null;
    try {
      const body = await req.json();
      if (body?.capsuleId) capsuleFilter = String(body.capsuleId);
    } catch {
      /* no body — scheduled invocation */
    }

    const { data: dueCapsules, error: capErr } = await supabase
      .from('capsules')
      .select('id, title, opening_at')
      .lte('opening_at', new Date().toISOString())
      .gte('opening_at', new Date(Date.now() - 24 * 3600 * 1000).toISOString());

    if (capErr) throw capErr;

    const results: Array<Record<string, unknown>> = [];

    for (const capsule of dueCapsules ?? []) {
      if (capsuleFilter && capsule.id !== capsuleFilter) continue;

      const { data: members } = await supabase
        .from('capsule_members')
        .select('id, user_id, display_name, public_name_consent, email_notification_consent, whatsapp_notification_consent')
        .eq('capsule_id', capsule.id);

      for (const member of members ?? []) {
        const channels: Array<'email' | 'whatsapp'> = [];
        if (member.email_notification_consent) channels.push('email');
        if (member.whatsapp_notification_consent) channels.push('whatsapp');

        for (const channel of channels) {
          const idempotencyKey = `${capsule.id}:${member.user_id}:${channel}:opening`;

          // Duplicate-send prevention: the unique index makes the insert the lock.
          const { data: claimed, error: claimErr } = await supabase
            .from('notification_logs')
            .insert({
              capsule_id: capsule.id,
              user_id: member.user_id,
              channel,
              event_type: 'capsule_opened',
              delivery_status: 'pending',
              idempotency_key: idempotencyKey,
            })
            .select('id')
            .single();

          if (claimErr || !claimed) {
            results.push({ capsule: capsule.id, member: member.user_id, channel, status: 'duplicate' });
            continue;
          }

          try {
            const { data: prefs } = await supabase
              .from('notification_preferences')
              .select('email, phone_number, email_enabled, whatsapp_enabled')
              .eq('user_id', member.user_id)
              .maybeSingle();

            if (channel === 'email') {
              if (!prefs?.email_enabled) throw new Error('Participant email delivery disabled.');
              const recipient = prefs?.email;
              if (!recipient) throw new Error('No email address on file.');
              const resendKey = Deno.env.get('RESEND_API_KEY');
              if (!resendKey) throw new Error('RESEND_API_KEY secret is not configured.');
              const resp = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${resendKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  from: 'Five Years From Now <letters@resend.dev>',
                  to: recipient,
                  subject: 'Your past is waiting to meet you.',
                  html: EMAIL_TEMPLATE(member.display_name, `${APP_URL}/capsule/${capsule.id}/open`),
                }),
              });
              if (!resp.ok) {
                const body = await resp.text();
                throw new Error(`Resend error ${resp.status}: ${body.slice(0, 200)}`);
              }
              await supabase
                .from('notification_logs')
                .update({ delivery_status: 'sent', sent_at: new Date().toISOString() })
                .eq('id', claimed.id);
              results.push({ capsule: capsule.id, member: member.user_id, channel, status: 'sent' });
            } else {
              // WhatsApp Business Cloud API
              if (!prefs?.whatsapp_enabled) throw new Error('Participant WhatsApp delivery disabled.');
              const phone = prefs?.phone_number;
              if (!phone) throw new Error('No WhatsApp number on file.');
              const token = Deno.env.get('WHATSAPP_TOKEN');
              const phoneId = Deno.env.get('WHATSAPP_PHONE_ID');
              if (!token || !phoneId) throw new Error('WhatsApp credentials are not configured.');
              const resp = await fetch(`https://graph.facebook.com/v19.0/${phoneId}/messages`, {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${token}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  messaging_product: 'whatsapp',
                  to: phone,
                  type: 'text',
                  text: {
                    body: `Dear ${member.display_name},\n\nFive years ago, you left a letter for yourself.\n\nToday, the time has come.\n\nYour past self is waiting to meet you.\n\nYour Five Years From Now capsule is ready.\n\nReturn to your memories:\n${APP_URL}/capsule/${capsule.id}/open`,
                  },
                }),
              });
              if (!resp.ok) {
                const body = await resp.text();
                throw new Error(`WhatsApp error ${resp.status}: ${body.slice(0, 200)}`);
              }
              await supabase
                .from('notification_logs')
                .update({ delivery_status: 'sent', sent_at: new Date().toISOString() })
                .eq('id', claimed.id);
              results.push({ capsule: capsule.id, member: member.user_id, channel, status: 'sent' });
            }
          } catch (err) {
            await supabase
              .from('notification_logs')
              .update({
                delivery_status: 'failed',
                error_message: err instanceof Error ? err.message : 'Unknown error',
              })
              .eq('id', claimed.id);
            results.push({
              capsule: capsule.id,
              member: member.user_id,
              channel,
              status: 'failed',
              error: err instanceof Error ? err.message : 'Unknown error',
            });
          }
        }
      }
    }

    return new Response(JSON.stringify({ ok: true, processed: results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
