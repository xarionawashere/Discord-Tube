import { Client, EmbedBuilder, type TextChannel } from "discord.js";
import type { Pool } from "pg";
import type { BotConfiguration } from "../config.js";
import { resolveEventChannel } from "../routing.js";
import { clipText, errorMessage } from "../utils/text.js";

type OutboxEvent = {
  id: string;
  event_type: string;
  payload: Record<string, unknown>;
  attempts: number;
  max_attempts: number;
};

export class OutboxConsumer {
  private timer: ReturnType<typeof setInterval> | undefined;
  private pollPromise: Promise<void> | undefined;
  private stopping = false;

  constructor(
    private readonly client: Client,
    private readonly database: Pool,
    private readonly config: BotConfiguration
  ) {}

  start(intervalMs = 5000): void {
    if (this.timer) return;
    this.stopping = false;
    this.timer = setInterval(() => this.tick(), intervalMs);
    this.tick();
  }

  async stop(): Promise<void> {
    this.stopping = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    await this.pollPromise;
  }

  private tick(): void {
    if (this.stopping || this.pollPromise || !this.client.isReady()) return;
    this.pollPromise = this.consumeBatch()
      .catch((error: unknown) => {
        console.error("Outbox poll failed", { error: errorMessage(error) });
      })
      .finally(() => {
        this.pollPromise = undefined;
      });
  }

  private async consumeBatch(): Promise<void> {
    const events = await this.claimEvents();
    for (const event of events) {
      if (this.stopping) break;
      try {
        await this.deliverEvent(event);
      } catch (error) {
        await this.scheduleRetry(event, error);
      }
    }
  }

  private async claimEvents(): Promise<OutboxEvent[]> {
    const result = await this.database.query(
      `WITH candidates AS (
         SELECT id
           FROM notification_outbox
          WHERE processed_at IS NULL
            AND dead_lettered_at IS NULL
            AND available_at <= now()
            AND (locked_until IS NULL OR locked_until < now())
          ORDER BY created_at ASC
          FOR UPDATE SKIP LOCKED
          LIMIT 10
       )
       UPDATE notification_outbox AS event
          SET locked_until = now() + interval '2 minutes',
              attempts = event.attempts + 1
         FROM candidates
        WHERE event.id = candidates.id
       RETURNING event.id, event.event_type, event.payload, event.attempts, event.max_attempts`
    );
    return result.rows as OutboxEvent[];
  }

  private async deliverEvent(event: OutboxEvent): Promise<void> {
    const channelId = resolveEventChannel(event.event_type, this.config.channels);
    if (!channelId) throw new Error("No Discord channel configured for event type " + event.event_type);

    const channel = await this.client.channels.fetch(channelId);
    if (!channel || !channel.isTextBased() || !("send" in channel)) {
      throw new Error("Configured Discord target channel is unavailable for " + event.event_type);
    }

    const payload = event.payload ?? {};
    const title = clipText(payload.title, 240) || event.event_type.replaceAll(".", " ");
    const description = clipText(payload.description ?? payload.message, 3500) ||
      "Discord Tube üzerinde yeni bir platform olayı oluştu.";
    const videoId = clipText(payload.slug ?? payload.videoId ?? payload.video_id, 120);
    const severity = clipText(payload.severity, 30);
    const url = videoId && event.event_type === "video.published"
      ? this.config.siteBaseUrl + "/watch/" + encodeURIComponent(videoId)
      : this.config.siteBaseUrl;
    const color = event.event_type === "platform.incident" ? 0xf04458 :
      event.event_type.includes("moderation") || event.event_type === "video.reported" ? 0xf6b94a : 0xa78bfa;

    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(title)
      .setDescription(description)
      .setURL(url)
      .addFields({ name: "Olay", value: event.event_type, inline: true });

    if (severity) embed.addFields({ name: "Önem", value: severity, inline: true });
    if (videoId) embed.addFields({ name: "Video", value: videoId, inline: true });
    embed.setFooter({ text: "Discord Tube · Olay " + event.id.slice(0, 8) }).setTimestamp();

    await (channel as TextChannel).send({ embeds: [embed], allowedMentions: { parse: [] } });
    await this.database.query(
      "UPDATE notification_outbox SET processed_at = now(), locked_until = NULL, last_error = NULL WHERE id = $1",
      [event.id]
    );
  }

  private async scheduleRetry(event: OutboxEvent, error: unknown): Promise<void> {
    const message = errorMessage(error);
    if (event.attempts >= event.max_attempts) {
      await this.database.query(
        "UPDATE notification_outbox SET dead_lettered_at = now(), locked_until = NULL, last_error = $2 WHERE id = $1",
        [event.id, message]
      );
      console.error("Outbox event dead-lettered", { eventId: event.id, error: message });
      return;
    }

    await this.database.query(
      `UPDATE notification_outbox
          SET locked_until = NULL,
              available_at = now() + (LEAST(3600, 15 * power(2, LEAST(attempts, 8)))::text || ' seconds')::interval,
              last_error = $2
        WHERE id = $1`,
      [event.id, message]
    );
    console.error("Outbox event scheduled for retry", {
      eventId: event.id,
      attempt: event.attempts,
      maxAttempts: event.max_attempts,
      error: message
    });
  }
}
