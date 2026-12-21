// Fixed regional observation station; no visitor location or identifiers are sent.
import type { Express } from "express";

type Weather = { temperature: number; windBft: number; windDirection: string; condition: string; observedAt: string };
let cached: Weather | null = null;
let nextRequestAt = 0;
let pending: Promise<Weather | null> | null = null;
const maxAge = 3 * 3600000;
const windThresholds = [1, 4, 7, 11, 17, 22, 28, 34, 41, 48, 56, 64];

function fresh(weather: Weather | null) {
  if (!weather) return null;
  const age = Date.now() - Date.parse(weather.observedAt);
  return age >= -300000 && age <= maxAge ? weather : null;
}

export function parseObservation(value: unknown): Weather | null {
  if (!Array.isArray(value)) return null;
  const row = value[0];
  if (!row || row.icaoId !== "EHKD" || typeof row.temp !== "number" ||
      !Number.isFinite(row.temp) || row.temp < -60 || row.temp > 60 ||
      typeof row.wspd !== "number" || !Number.isFinite(row.wspd) || row.wspd < 0 ||
      typeof row.obsTime !== "number") return null;
  const time = new Date(row.obsTime * 1000);
  if (!Number.isFinite(time.getTime())) return null;
  const windBft = windThresholds.filter(t => row.wspd >= t).length;
  const directions = ["Noord", "Noordoost", "Oost", "Zuidoost", "Zuid", "Zuidwest", "West", "Noordwest"];
  const windDirection = windBft === 0 ? "Windstil" : typeof row.wdir === "number" && Number.isFinite(row.wdir) && row.wdir >= 0 && row.wdir <= 360
    ? directions[Math.round(row.wdir / 45) % 8] : "Wisselend";
  const wx = typeof row.wxString === "string" ? row.wxString : "";
  const clouds = Array.isArray(row.clouds) ? row.clouds.map((c: {cover?: string}) => c?.cover) : [];
  const condition = /TS/.test(wx) ? "thunder" : /SN|SG|PL/.test(wx) ? "snow" : /RA|DZ|SH/.test(wx) ? "rain" :
    /FG|BR/.test(wx) ? "fog" : clouds.some(c => c === "OVC" || c === "BKN" || c === "VV") ? "cloudy" :
    clouds.some(c => c === "SCT" || c === "FEW") ? "partly" :
    clouds.some(c => c === "CLR" || c === "SKC" || c === "NSC" || c === "NCD") || /\bCAVOK\b/.test(String(row.rawOb || "")) ? "clear" : "unknown";
  return fresh({ temperature: row.temp, windBft, windDirection, condition, observedAt: time.toISOString() });
}

async function currentWeather(): Promise<Weather | null> {
  if (pending) return pending;
  if (Date.now() < nextRequestAt) return fresh(cached);
  nextRequestAt = Date.now() + 10 * 60000;
  pending = (async () => {
    try {
      const response = await fetch("https://aviationweather.gov/api/data/metar?ids=EHKD&format=json", {
        headers: { "User-Agent": "DikkeZeehondWebsite/1.0 (info@dikkezeehond.nl)", Accept: "application/json" },
        signal: AbortSignal.timeout(6000),
      });
      if (response.ok && response.status !== 204) {
        const result = parseObservation(await response.json());
        if (result) cached = result;
      }
    } catch { /* The website and sun times remain available during an upstream outage. */ }
    return fresh(cached);
  })();
  try { return await pending; } finally { pending = null; }
}

export function registerBeachWeather(app: Express) {
  app.get("/api/beach-weather", async (_req, res) => {
    const weather = await currentWeather();
    res.setHeader("Cache-Control", weather ? "public, max-age=300" : "no-store");
    if (!weather) return res.status(503).json({ message: "Weergegevens niet beschikbaar" });
    return res.json(weather);
  });
}
