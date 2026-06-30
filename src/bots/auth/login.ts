import { Bot } from "mineflayer";
import { logInfo } from "#api/structures/utils/webhook";

export async function login(bot: Bot, password: string): Promise<void> {
  bot.chat(`/login ${password}`);

  await logInfo("Login enviado", `Bot **${bot.username}** enviou o comando de login.`);
}

export async function registrar(bot: Bot, password: string): Promise<void> {
  bot.chat(`/register ${password} ${password}`);

  await logInfo("Registro enviado", `Bot **${bot.username}** enviou o comando de registro.`);
}