/* Gera o par de chaves do aviso no navegador. Rode uma vez e guarde as duas
   linhas no ambiente da API; trocar o par cancela os avisos de quem já aceitou. */
import crypto from "node:crypto";
const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const { x, y } = publicKey.export({ format: "jwk" });
const ponto = Buffer.concat([Buffer.from([4]), Buffer.from(x, "base64url"), Buffer.from(y, "base64url")]);
console.log(`VAPID_PUBLIC_KEY=${ponto.toString("base64url")}\nVAPID_PRIVATE_KEY=${privateKey.export({ format: "jwk" }).d}`);
