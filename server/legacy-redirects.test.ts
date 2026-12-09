import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, existsSync } from "node:fs";
import express from "express";
import { legacyRedirects, serveLegacyRedirects } from "./legacy-redirects";

test("legacy aliases redirect once; active pages, widgets and private routes pass through", async () => {
  const app = express();
  serveLegacyRedirects(app);
  app.use((_req, res) => res.status(204).end());
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address() as { port: number };
  const base = `http://127.0.0.1:${address.port}`;
  try {
    const home = readFileSync("client/src/pages/Home.tsx", "utf8");
    for (const [source, target] of legacyRedirects) {
      for (const method of ["GET", "HEAD"]) {
        const response = await fetch(base + source + "?date=2020-01-01&redirect=https://example.com", { method, redirect: "manual" });
        assert.equal(response.status, 301, source);
        assert.equal(response.headers.get("location"), target);
      }
      assert(home.includes(target.split("#")[0]), "Destination must match the homepage");
      if (target.startsWith("/")) {
        const path = target.split("#")[0];
        assert(existsSync("client/public" + path), "Current PDF must exist");
        assert(!legacyRedirects.has(path.toLowerCase()), "No redirect chains");
      }
    }
    for (const path of ["/RESERVEREN/", "/%72eserveren"]) {
      assert.equal((await fetch(base + path, { redirect: "manual" })).status, 301);
    }
    for (const path of ["/", "/api/ping", "/groepen.html", "/groepen-assets/motion.js", "/trouwen-feesten.html", "/trouwen-assets/footer.js", "/menu/Menukaart_winter_2027.pdf", "/menu/kerstmenu-2026-met-vega.pdf", "/application/files/unrelated.pdf", "/download_file/view/unknown/254", "/reserveren/unknown"]) {
      assert.equal((await fetch(base + path, { redirect: "manual" })).status, 204, path);
    }
    assert.equal((await fetch(base + "/reserveren", { method: "POST", redirect: "manual" })).status, 204);
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});
