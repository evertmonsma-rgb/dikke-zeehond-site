import type { Express } from "express";

// Exact aliases found in search results or retained from earlier website versions.
// Keep current menu destinations aligned with SITE / CHRISTMAS in Home.tsx.
const currentMenu = "/menu/Menukaart_winter_2027.pdf#page=1";
const currentChristmasMenu = "/menu/kerstmenu-2026-met-vega.pdf#page=1";
const currentBooking = "https://widget.guestplan.com/?i=e0bd256fce2d473ce637333d6d8580e31c2a8692";

export const legacyRedirects = new Map<string, string>([
  ["/application/files/5917/7303/1994/menukaart_zomer_2026.pdf", currentMenu],
  ["/application/files/3817/5567/7708/menukaart_dikkezeehond_juiste.pdf", currentMenu],
  ["/application/files/7616/9217/9059/menukaart_dikke.pdf", currentMenu],
  ["/download_file/view/01affe59-160f-4685-8e18-bbc3da1f206e/254", currentMenu],
  ["/menu/menukaart_zomer_2026.pdf", currentMenu],
  ["/menu/menukaart-winter.pdf", currentMenu],
  ["/menu/winter-menu.pdf", currentMenu],
  ["/menu/kerstmenu-2026.pdf", currentChristmasMenu],
  ["/reserveren", currentBooking],
]);

export function serveLegacyRedirects(app: Express) {
  // Run before static files and the SPA fallback. Only public, known GET/HEAD
  // aliases are redirected; do not capture APIs, private previews or new files.
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    let pathname: string;
    try { pathname = decodeURIComponent(req.path).toLowerCase().replace(/\/+$/, ""); }
    catch { return next(); }
    const destination = legacyRedirects.get(pathname);
    if (!destination) return next();
    // Do not carry outdated dates or arbitrary redirect query parameters over.
    // Explicit PDF fragments also replace obsolete page numbers in old links.
    res.set("Cache-Control", "public, max-age=3600");
    return res.redirect(301, destination);
  });
}
