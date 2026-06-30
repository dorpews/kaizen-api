import mineflayer from "mineflayer";
import { bots, server } from "#api/config/config.default";
import { solveChestCaptcha } from "#api/bots/auth/captcha/chest";
import { login, registrar } from "#api/bots/auth/login";
import { logInfo, logError } from "#api/structures/utils/webhook";

const sleep = (ms: number) =>
  new Promise(resolve => setTimeout(resolve, ms));

let onlineBots = 0;
let finished = false;

const activeBots: mineflayer.Bot[] = [];

export function getActiveBots(): mineflayer.Bot[] {
  return activeBots;
}

async function startAuth(bot: mineflayer.Bot, password: string) {
  await solveChestCaptcha(bot);

  bot.on("messagestr", async (msg) => {
    if (msg.includes("Crie uma conta usando")) {
      await registrar(bot, password);
      return;
    }

    if (msg.includes("Autentique-se usando")) {
      await login(bot, password);
      return;
    }
  });
}

async function createBot(cfg: typeof bots[number]) {
  const bot = mineflayer.createBot({
    host: server.host,
    port: server.port,
    username: cfg.username,
    version: server.version,
  });

  bot.once("spawn", async () => {
    onlineBots++;
    activeBots.push(bot);

    await logInfo(
      "Bot conectado",
      `Bot **${cfg.username}** conectou ao servidor.`
    );

    if (onlineBots === bots.length && !finished) {
      finished = true;
      console.log("\x1b[32m✓ All the bots are online\x1b[0m");
    }

    await startAuth(bot, cfg.password);
  });

  bot.on("end", async (reason) => {
    console.log(
      `\x1b[31m✘ ${cfg.username} Disconnect from server, reason: ${reason || "unknown"}\x1b[0m`
    );

    await logInfo(
      "Bot desconectado",
      `Bot **${cfg.username}** desconectou do servidor.`
    );

    const index = activeBots.indexOf(bot);
    if (index !== -1) activeBots.splice(index, 1);

    onlineBots = Math.max(0, onlineBots - 1);
    finished = false;

    await sleep(60000);

    createBot(cfg);
  });

  bot.on("error", async (err) => {
    console.log(
      `\x1b[31m✘ ${cfg.username} Error: ${err.message}\x1b[0m`
    );

    await logError(
      "Erro no bot",
      `Bot **${cfg.username}** teve um erro.`,
      [
        {
          name: "Mensagem",
          value: err.message,
        },
      ]
    );
  });
}

export async function startBots() {
  for (const cfg of bots) {
    createBot(cfg);
    await sleep(30000);
  }
}