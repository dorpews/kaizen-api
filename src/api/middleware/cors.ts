/**
 * CORS manual.
 *
 * O plugin embutido `azurajs/cors` está quebrado na v2.7.1 — ele usa
 * `ctx.request`/`ctx.response`, mas o AzuraClient só fornece `ctx.req`/`ctx.res`.
 * Por isso desativamos o plugin no azura.config.json e usamos este middleware
 * no lugar, registrado via `app.use(corsMiddleware)`.
 *
 * IMPORTANTE: a função precisa ter exatamente 1 parâmetro (ctx).
 * Se tiver 2+ parâmetros, a AzuraJS chama no formato antigo
 * (req, res, next) em vez de (ctx), e ctx.res vira undefined.
 */
export function corsMiddleware(ctx: any) {
  ctx.res.setHeader("Access-Control-Allow-Origin", "*");
  ctx.res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  ctx.res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  // Workaround: a camada node:http do Bun às vezes não fecha o socket
  // keep-alive direito depois do res.end(), deixando o cliente (curl etc.)
  // pendurado esperando a conexão. Forçar "Connection: close" evita isso.
  ctx.res.setHeader("Connection", "close");

  if (ctx.req.method === "OPTIONS") {
    ctx.res.status(204).send();
    return;
  }

  return ctx.next();
}
