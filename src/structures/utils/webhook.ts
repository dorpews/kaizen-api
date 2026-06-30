import { env } from "#api/env";
import { webhook } from "#api/config/config.default";

interface WebhookField {
  name: string;
  value: string;
  inline?: boolean;
}

interface WebhookLogPayload {
  title: string;
  description?: string;
  color?: number;
  fields?: WebhookField[];
}

const COLORS = {
  success: 0xA50BE9,
  error: 0xed4245,
  info: 0xA50BE9,
} as const;

const WEBHOOK_USERNAME = webhook.username;
const WEBHOOK_AVATAR = webhook.avatar;

async function send(payload: WebhookLogPayload): Promise<void> {
  try {
    await fetch(env.WEBHOOK_LOGS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: WEBHOOK_USERNAME,
        avatar_url: WEBHOOK_AVATAR,
        embeds: [
          {
            title: payload.title + " - by lupiew & NczinX",
            description: payload.description,
            color: payload.color ?? COLORS.info,
            fields: payload.fields,
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
  } catch (err) {
    console.error("[webhook] falha ao enviar log:", err);
  }
}

export function logSuccess(title: string, description: string, fields?: WebhookField[]) {
  return send({ title, description, color: COLORS.success, fields });
}

export function logError(title: string, description: string, fields?: WebhookField[]) {
  return send({ title, description, color: COLORS.error, fields });
}

export function logInfo(title: string, description: string, fields?: WebhookField[]) {
  return send({ title, description, color: COLORS.info, fields });
}
