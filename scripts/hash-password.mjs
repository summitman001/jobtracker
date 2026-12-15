// Kullanım: npm run auth:hash
// Parolayı ekranda göstermeden sorar ve .env'ye yazılacak AUTH_PASSWORD_HASH değerini üretir.
// Parola hiçbir yere kaydedilmez, komut satırı argümanı olarak da alınmaz (kabuk geçmişine girmesin).
import { randomBytes, scrypt } from "node:crypto";

const N = 16384, r = 8, p = 1, KEY_LENGTH = 64;

function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) return reject(new Error("Bu komut etkileşimli bir terminal gerektirir."));
    process.stdout.write(prompt);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(value);
        }
        if (ch === "\u0003") process.exit(130); // Ctrl+C
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    };
    process.stdin.on("data", onData);
  });
}

const password = await readHidden("Yeni parola (en az 12 karakter): ");
const again = await readHidden("Parolayı tekrar girin: ");
if (password !== again) { console.error("Parolalar eşleşmiyor."); process.exit(1); }
if (password.length < 12) { console.error("Parola en az 12 karakter olmalı."); process.exit(1); }

const salt = randomBytes(16);
scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, { N, r, p, maxmem: 128 * N * r * 2 }, (err, key) => {
  if (err) { console.error(err.message); process.exit(1); }
  console.log("\n.env dosyanıza şu satırı ekleyin (tırnak kullanmayın):\n");
  console.log(`AUTH_PASSWORD_HASH=${["scrypt", N, r, p, salt.toString("base64url"), key.toString("base64url")].join(":")}`);
});
