import { AzuraClient } from "azurajs";
import { applyDecorators } from "azurajs/decorators";
import { startBots } from "#api/bots/index";
import { StatsController } from "#api/api/controllers/stats.controller";
import { corsMiddleware } from "#api/api/middleware/cors";

const app = new AzuraClient();
app.use(corsMiddleware);
applyDecorators(app, [StatsController]);

startBots();

const port = Number(process.env.PORT ?? 3000);
await app.listen(port);

console.log(`\x1b[32m✓ API rodando na porta ${port}\x1b[0m`);
