import { Controller, Get, Param, Res } from "azurajs/decorators";
import { HttpError } from "azurajs/http-error";
import type { ResponseServer } from "azurajs";
import { getBedwarsStats } from "#api/bots/stats/index";
import { acquireBot, releaseBot } from "#api/bots/pool";
import { getActiveBots } from "#api/bots/index";

const USERNAME_REGEX = /^[a-zA-Z0-9_]{2,16}$/;

@Controller("/api")
export class StatsController {
  @Get("/status")
  status(@Res() res: ResponseServer) {
    res.json({
      online: true,
      botsOnline: getActiveBots().length,
    });
  }

  @Get("/stats/:username")
  async getStats(@Param("username") username: string, @Res() res: ResponseServer) {
    if (!username || !USERNAME_REGEX.test(username)) {
      throw new HttpError(400, "Nome de usuário inválido.");
    }

    const bot = await acquireBot();
    if (!bot) {
      throw new HttpError(503, "Nenhum bot disponível no momento, tente novamente em instantes.");
    }

    try {
      const stats = await getBedwarsStats(bot, username);

      if (!stats) {
        throw new HttpError(404, "Estatísticas não encontradas (jogador inexistente ou com stats ocultas).");
      }

      res.json({
        username,
        bedwars: stats,
      });
    } finally {
      releaseBot(bot);
    }
  }
}
