import type { Bot } from "mineflayer";
import { getActiveBots } from "#api/bots/index";

/**
 * Pool simples de bots: garante que cada bot só atende uma
 * requisição de stats por vez (já que abrir GUI/inventário é
 * um processo stateful e não pode rodar concorrente no mesmo bot).
 */
const busy = new Set<Bot>();
const waiters: Array<() => void> = [];

export async function acquireBot(timeoutMs = 15000): Promise<Bot | null> {
  const deadline = Date.now() + timeoutMs;

  while (true) {
    if (getActiveBots().length === 0) return null;

    const bot = getActiveBots().find((b) => !busy.has(b));
    if (bot) {
      busy.add(bot);
      return bot;
    }

    const remaining = deadline - Date.now();
    if (remaining <= 0) return null;

    await Promise.race([
      new Promise<void>((resolve) => waiters.push(resolve)),
      new Promise<void>((resolve) => setTimeout(resolve, remaining)),
    ]);
  }
}

export function releaseBot(bot: Bot) {
  busy.delete(bot);
  const next = waiters.shift();
  if (next) next();
}
