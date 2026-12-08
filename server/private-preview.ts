import { createDecipheriv, createHash, scryptSync, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Express } from "express";

type PreviewFile = { type: string; data: string };
type Envelope = { salt: string; iv: string; tag: string; verifier: string; data: string };

// Only encrypted content is deployed: the repository is public.
export function servePrivatePreview(app: Express) {
  const envelope: Envelope = JSON.parse(readFileSync(path.resolve("dist/private/trouwen.enc.json"), "utf8"));
  const expected = Buffer.from(envelope.verifier, "hex");
  let files: Record<string, PreviewFile> | undefined;

  app.use((req, res, next) => {
    let pathname: string;
    try { pathname = decodeURIComponent(req.path).toLowerCase(); }
    catch { return res.status(400).end(); }
    if (!["/trouwen-feesten.html", "/groepen.html"].includes(pathname) &&
        !pathname.startsWith("/trouwen-assets/") && !pathname.startsWith("/groepen-assets/")) return next();
    res.set({
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Vary": "Authorization",
    });
    const authorization = req.headers.authorization || "";
    let username = "", password = "";
    if (authorization.startsWith("Basic ") && authorization.length < 512) {
      const decoded = Buffer.from(authorization.slice(6), "base64").toString("utf8");
      const colon = decoded.indexOf(":");
      if (colon >= 0) { username = decoded.slice(0, colon); password = decoded.slice(colon + 1); }
    }
    const actual = createHash("sha256").update(envelope.salt + ":" + password).digest();
    if (!timingSafeEqual(expected, actual) || username !== "preview") {
      res.set("WWW-Authenticate", 'Basic realm="Dikke Zeehond - besloten preview", charset="UTF-8"');
      return res.status(401).type("text").send("Deze preview is besloten. Log in met de ontvangen gegevens.");
    }
    if (req.method !== "GET" && req.method !== "HEAD") return res.status(405).end();
    try {
      if (!files) {
        const key = scryptSync(password, Buffer.from(envelope.salt, "hex"), 32);
        const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(envelope.iv, "hex"));
        decipher.setAuthTag(Buffer.from(envelope.tag, "hex"));
        const plaintext = Buffer.concat([decipher.update(Buffer.from(envelope.data, "base64")), decipher.final()]);
        files = JSON.parse(plaintext.toString("utf8"));
      }
      const file = files && Object.hasOwn(files, pathname) ? files[pathname] : undefined;
      if (!file) return res.status(404).end();
      return res.type(file.type).send(Buffer.from(file.data, "base64"));
    } catch {
      return res.status(503).type("text").send("De preview is tijdelijk niet beschikbaar.");
    }
  });
}
