import { Bot } from "mineflayer";
import { findItemIds, normalize } from "./item-names";
import { logSuccess, logError, logInfo } from "#api/structures/utils/webhook";

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForSlots(window: any, attempts = 10, delayMs = 150): Promise<void> {
  for (let i = 0; i < attempts; i++) {
    const hasItems = window.slots?.some((s: any) => s != null);
    if (hasItems) return;
    await sleep(delayMs);
  }
}

async function clickMatchingSlot(bot: Bot, window: any, targetRaw: string): Promise<boolean> {
  const target = normalize(targetRaw);
  const possibleIds = findItemIds(target);

  await waitForSlots(window);

  const candidate = window.slots.find((item: any) => {
    if (!item) return false;
    if (possibleIds.includes(item.name)) return true;
    const dispName = normalize(item.displayName ?? item.name ?? "");
    return dispName === target;
  });

  if (!candidate) {
    const present = window.slots
      .filter((s: any) => s != null)
      .map((s: any) => s.name);

    console.warn(
      `[captcha] não achei item para "${targetRaw}" (norm: "${target}"). Itens na janela: ${present.join(", ")}`
    );

    await logError(
      "Item do captcha não encontrado",
      `Bot **${bot.username}** não encontrou item para **${targetRaw}**`,
      [{ name: "Itens disponíveis na janela", value: present.join(", ") || "nenhum" }]
    );

    return false;
  }

  await bot.clickWindow(candidate.slot, 0, 0);

  await logSuccess(
    "Captcha resolvido",
    `Bot **${bot.username}** resolveu o captcha **${targetRaw}**`,
    [{ name: "Item clicado", value: candidate.name, inline: true }]
  );

  return true;
}

export function solveChestCaptcha(bot: Bot): Promise<void> {
  return new Promise((resolve) => {
    let captchaOpened = false;
    let timeout: NodeJS.Timeout;

    const finish = () => {
      bot.removeListener("windowOpen", onWindowOpen);
      clearTimeout(timeout);
      resolve();
    };

    const onWindowOpen = async (window: any) => {
      clearTimeout(timeout);

      const title = String(window.title ?? "");
      const match = title.match(/Encontre o\(a\) (.+)/i);

      if (!match) {
        finish();
        return;
      }

      captchaOpened = true;
      const target = match[1].replace(/["“”]/g, "");
      await clickMatchingSlot(bot, window, target);

      timeout = setTimeout(finish, 3000);
    };

    bot.on("windowOpen", onWindowOpen);
    timeout = setTimeout(async () => {

      if (!captchaOpened) {
        await logInfo(
          "Enviado pro lobby",
          `Bot **${bot.username}** foi direto pro lobby.`
        );
      }

      finish();
    }, 8000);
  });
}