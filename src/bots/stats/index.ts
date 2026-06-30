import { Bot } from "mineflayer";
import nbt from "prismarine-nbt";
import { logError, logInfo } from "#api/structures/utils/webhook";

export interface BedwarsStats {
  level: number;
  exp: number;
  partidas: number;
  vitorias: number;
  derrotas: number;
  winStreak: number;
  melhorWinStreak: number;
  camasPerdidas: number;
  camasQuebradas: number;
  kills: number;
  mortes: number;
  assistencias: number;
  killsFinais: number;
  mortesFinais: number;
  assistenciasFinais: number;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function stripColor(text: string): string {
  return text.replace(/§[0-9a-fk-or]/gi, "");
}

function getLore(item: any): string[] {
  if (!item?.nbt) return [];
  try {
    const simplified: any = nbt.simplify(item.nbt);
    return simplified?.display?.Lore ?? [];
  } catch {
    return [];
  }
}

function extractNumber(text: string, label: string): number {
  const regex = new RegExp(`${label}:\\s*\\[?(\\d+)`, "i");
  const match = text.match(regex);
  return match ? Number(match[1]) : 0;
}

function parseStats(lore: string[]): BedwarsStats | null {
  const text = lore.map(stripColor).join("\n");
  if (!/n[íi]vel/i.test(text)) return null;

  return {
    level: extractNumber(text, "N[íi]vel"),
    exp: extractNumber(text, "Exp"),
    partidas: extractNumber(text, "Partidas"),
    vitorias: extractNumber(text, "Vit[óo]rias"),
    derrotas: extractNumber(text, "Derrotas"),
    winStreak: extractNumber(text, "Win Streak"),
    melhorWinStreak: extractNumber(text, "Melhor Win Streak"),
    camasPerdidas: extractNumber(text, "Camas Perdidas"),
    camasQuebradas: extractNumber(text, "Camas Quebradas"),
    kills: extractNumber(text, "Kills"),
    mortes: extractNumber(text, "Mortes"),
    assistencias: extractNumber(text, "Assist[êe]ncia"),
    killsFinais: extractNumber(text, "Kills Finais"),
    mortesFinais: extractNumber(text, "Mortes Finais"),
    assistenciasFinais: extractNumber(text, "Assist[êe]ncia Final"),
  };
}

function waitForWindow(bot: Bot, timeoutMs = 5000): Promise<any | null> {
  return new Promise((resolve) => {
    const onOpen = (window: any) => {
      bot.removeListener("windowOpen", onOpen);
      clearTimeout(timer);
      resolve(window);
    };
    const timer = setTimeout(() => {
      bot.removeListener("windowOpen", onOpen);
      resolve(null);
    }, timeoutMs);
    bot.on("windowOpen", onOpen);
  });
}

async function waitForItems(bot: Bot, attempts = 20, delayMs = 250): Promise<any[]> {
  for (let i = 0; i < attempts; i++) {
    const current = bot.currentWindow as any;
    const items = current?.slots?.filter((s: any) => s != null) ?? [];
    if (items.length > 0) return current.slots;
    await sleep(delayMs);
  }
  return (bot.currentWindow as any)?.slots ?? [];
}

function findBedItem(slots: any[]): any | null {
  return (
    slots.find((item: any) => {
      if (!item) return false;
      const name = String(item.displayName ?? item.name ?? "").toLowerCase();
      return name.includes("bed") || name.includes("cama");
    }) ?? null
  );
}

function waitForChatError(bot: Bot, timeoutMs: number): Promise<string | null> {
  return new Promise((resolve) => {
    const onMessage = (msg: string) => {
      const text = stripColor(msg);

      if (text.includes("Alvo não encontrado") || text.includes("Alvo nQo encontrado")) {
        bot.removeListener("messagestr", onMessage);
        clearTimeout(timer);
        resolve("not_found");
        return;
      }

      if (text.includes("desativou a visibilidade das estatísticas")) {
        bot.removeListener("messagestr", onMessage);
        clearTimeout(timer);
        resolve("hidden");
        return;
      }
    };

    const timer = setTimeout(() => {
      bot.removeListener("messagestr", onMessage);
      resolve(null);
    }, timeoutMs);

    bot.on("messagestr", onMessage);
  });
}

export async function getBedwarsStats(bot: Bot, username: string): Promise<BedwarsStats | null> {
  bot.chat(`/stats ${username}`);

  const result = await Promise.race([
    waitForWindow(bot).then((window) => ({ type: "window" as const, window })),
    waitForChatError(bot, 5000).then((reason) => ({ type: "chat" as const, reason })),
  ]);

  if (result.type === "chat") {
    if (result.reason === "not_found") {
      await logInfo("Stats: jogador não encontrado", `O jogador **${username}** não foi encontrado.`);
    } else if (result.reason === "hidden") {
      await logInfo(
        "Stats: visibilidade desativada",
        `O jogador **${username}** desativou a visibilidade das estatísticas.`
      );
    } else {
      await logError("Stats: janela não abriu", `Não foi possível abrir estatísticas de **${username}**.`);
    }
    return null;
  }

  const firstWindow = result.window;
  if (!firstWindow) {
    await logError("Stats: janela não abriu", `Não foi possível abrir estatísticas de **${username}**.`);
    return null;
  }

  const firstSlots = await waitForItems(bot);

  const bedItem = findBedItem(firstSlots);
  if (!bedItem) {
    const present = firstSlots.filter((s: any) => s != null).map((s: any) => s.displayName ?? s.name);
    await logError(
      "Stats: item de Bed Wars não encontrado",
      `Não encontrei o item de Bed Wars no menu de **${username}**.`,
      [{ name: "Itens na janela", value: present.join(", ") || "nenhum" }]
    );
    bot.closeWindow(firstWindow);
    return null;
  }

  await bot.clickWindow(bedItem.slot, 0, 0);

  const secondWindow = await waitForWindow(bot);
  if (!secondWindow) {
    await logError(
      "Stats: detalhes não abriram",
      `Clique no item de Bed Wars não abriu o detalhamento de **${username}**.`
    );
    return null;
  }

  const secondSlots = await waitForItems(bot);

  let stats: BedwarsStats | null = null;
  for (const item of secondSlots) {
    if (!item) continue;
    const parsed = parseStats(getLore(item));
    if (parsed) {
      stats = parsed;
      break;
    }
  }

  bot.closeWindow(secondWindow);

  if (!stats) {
    await logError(
      "Stats: não consegui ler o lore",
      `O item detalhado de **${username}** não tinha as estatísticas esperadas.`
    );
    return null;
  }

  await logInfo(
    "Estatísticas obtidas",
    `Estatísticas de Bed Wars de **${username}** capturadas.`,
    [
      { name: "Nível", value: String(stats.level), inline: true },
      { name: "Vitórias", value: String(stats.vitorias), inline: true },
      { name: "Kills Finais", value: String(stats.killsFinais), inline: true },
    ]
  );

  return stats;
}