/**
 * Notification delivery architecture.
 *
 * 1. Database triggers and the daily `generate_reminders()` job write rows to `notifications`
 *    (channel = in_app). The app reads them live through Supabase Realtime.
 * 2. For email / WhatsApp, the job also writes rows with channel = 'email' | 'whatsapp'.
 *    `/api/cron/deliver` picks unsent rows and hands each one to the matching provider below,
 *    then stamps `sent_at`.
 * Providers are plain adapters so a different gateway can be swapped in without touching callers.
 */
export type OutgoingNotification = { id: string; to: string; title: string; body?: string | null; link?: string | null };

export interface NotificationProvider {
  channel: 'email' | 'whatsapp';
  isConfigured(): boolean;
  send(n: OutgoingNotification): Promise<void>;
}

export const emailProvider: NotificationProvider = {
  channel: 'email',
  isConfigured: () => !!process.env.EMAIL_PROVIDER_API_KEY,
  async send() {
    // Integrate your transactional email service's official API here.
    throw new Error('Email provider not configured');
  },
};

export const whatsappProvider: NotificationProvider = {
  channel: 'whatsapp',
  isConfigured: () => !!process.env.WHATSAPP_CLOUD_API_TOKEN && !!process.env.WHATSAPP_PHONE_NUMBER_ID,
  async send(n) {
    // WhatsApp Business Cloud API: business-initiated messages must use an approved template.
    const res = await fetch(`https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_CLOUD_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: n.to, type: 'template', template: { name: 'wedpilot_reminder', language: { code: 'en' }, components: [{ type: 'body', parameters: [{ type: 'text', text: n.title }] }] } }),
    });
    if (!res.ok) throw new Error(`WhatsApp API ${res.status}`);
  },
};

export const providers = [emailProvider, whatsappProvider];
