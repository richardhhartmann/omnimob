/* O IP de quem está do outro lado, e não o do último intermediário.

   A API vive atrás do Cloudflare do Render. Com `trust proxy: 1`, `req.ip` é o
   vizinho de um salto — que ali pode ser o próprio Cloudflare, e então todo
   limite por IP contaria clientes diferentes como um só. O `CF-Connecting-IP`
   é escrito pelo Cloudflare por cima do que o cliente mandar.

   Só no Render: em qualquer outro lugar o cabeçalho viria do próprio cliente,
   que escolheria o IP dele. */
export function ipDoCliente(req, _res, next) {
  const doCloudflare = process.env.RENDER ? req.headers["cf-connecting-ip"] : null;
  if (doCloudflare) Object.defineProperty(req, "ip", { value: String(doCloudflare).trim(), configurable: true });
  next();
}
