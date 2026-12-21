import { useEffect, useState } from "react";
import { Cloud, CloudRain, CloudSun, CloudSnow, CloudFog, Sun, Sunrise, Sunset, Wind } from "lucide-react";

const TIME_ZONE = "Europe/Amsterdam";
const localTime = new Intl.DateTimeFormat("nl-NL", {
  timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const localDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
});

// NOAA's solar equations, for the coast near Paal 20 in De Koog.
export function beachSunTimes(now: Date) {
  const parts = Object.fromEntries(localDate.formatToParts(now).map(p => [p.type, p.value]));
  const year = Number(parts.year);
  const day = Date.UTC(year, Number(parts.month) - 1, Number(parts.day));
  const dayOfYear = (day - Date.UTC(year, 0, 1)) / 86400000 + 1;
  const daysInYear = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
  const g = 2 * Math.PI / daysInYear * (dayOfYear - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2*g) - 0.040849 * Math.sin(2*g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2*g) + 0.000907 * Math.sin(2*g) - 0.002697 * Math.cos(3*g) + 0.00148 * Math.sin(3*g);
  const lat = 53.100 * Math.PI / 180;
  const angle = Math.acos(Math.cos(90.833 * Math.PI / 180) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl)) * 180 / Math.PI;
  const noon = 720 - 4 * 4.763 - eq;
  return {
    sunrise: localTime.format(new Date(day + Math.round(noon - 4 * angle) * 60000)),
    sunset: localTime.format(new Date(day + Math.round(noon + 4 * angle) * 60000)),
  };
}

type Weather = {
  temperature: number;
  windBft: number;
  windDirection: string;
  condition: string;
  observedAt: string;
};
const conditions = {
  clear: { icon: Sun, label: "Helder" },
  partly: { icon: CloudSun, label: "Halfbewolkt" },
  cloudy: { icon: Cloud, label: "Bewolkt" },
  rain: { icon: CloudRain, label: "Regen" },
  snow: { icon: CloudSnow, label: "Sneeuw" },
  fog: { icon: CloudFog, label: "Mist" },
  thunder: { icon: CloudRain, label: "Onweer" },
  unknown: { icon: Cloud, label: "Temperatuur" },
} as const;

export default function BeachWeather() {
  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState<Weather | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    async function update() {
      if (document.hidden) return;
      setNow(new Date());
      try {
        const response = await fetch("/api/beach-weather", {
          signal: controller.signal, headers: { Accept: "application/json" },
        });
        if (!response.ok) throw new Error("Weather unavailable");
        const data = await response.json() as Weather;
        const age = Date.now() - Date.parse(data.observedAt);
        if (!Number.isFinite(data.temperature) || !Number.isInteger(data.windBft) ||
            data.windBft < 0 || data.windBft > 12 || typeof data.windDirection !== "string" ||
            !Number.isFinite(age) || age < -300000 || age > 3*3600000) throw new Error("Invalid weather");
        if (!controller.signal.aborted) setWeather(data);
      } catch {
        if (!controller.signal.aborted) setWeather(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void update();
    const weatherTimer = window.setInterval(update, 10 * 60000);
    const clockTimer = window.setInterval(() => setNow(new Date()), 60000);
    document.addEventListener("visibilitychange", update);
    return () => {
      controller.abort();
      window.clearInterval(weatherTimer);
      window.clearInterval(clockTimer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const sun = beachSunTimes(now);
  const condition = weather && Object.prototype.hasOwnProperty.call(conditions, weather.condition)
    ? conditions[weather.condition as keyof typeof conditions] : conditions.unknown;
  const WeatherIcon = condition.icon;

  return (
    <section className="dz-beach-weather" aria-label="Vandaag aan zee">
      <style>{styles}</style>
      <div className="dz-beach-weather-heading">
        <p className="dz-beach-weather-kicker">Paal 20 · Texel</p>
        <h3>Vandaag aan zee.</h3>
      </div>
      <div className="dz-beach-weather-grid">
        <div>
          <WeatherIcon size={23} strokeWidth={1.5} aria-hidden="true" />
          <strong>{weather ? `${Math.round(weather.temperature)}°C` : "—"}</strong>
          <span>{weather ? condition.label : "Temperatuur"}</span>
        </div>
        <div>
          <Wind size={23} strokeWidth={1.5} aria-hidden="true" />
          <strong>{weather ? `${weather.windBft} Bft` : "—"}</strong>
          <span>{weather ? weather.windDirection : "Wind"}</span>
        </div>
        <div>
          <Sunrise size={23} strokeWidth={1.5} aria-hidden="true" />
          <strong>{sun.sunrise}</strong>
          <span>Zonsopkomst</span>
        </div>
        <div>
          <Sunset size={23} strokeWidth={1.5} aria-hidden="true" />
          <strong>{sun.sunset}</strong>
          <span>Zonsondergang</span>
        </div>
      </div>
      <p className="dz-beach-weather-source" aria-live="polite">
        {weather ? <>Weer in de regio · meting {localTime.format(new Date(weather.observedAt))} uur · <a href="https://aviationweather.gov/data/metar/?id=EHKD" target="_blank" rel="noopener noreferrer">De Kooy / NOAA</a></> : loading ? "Weergegevens ophalen…" : "Weergegevens momenteel niet beschikbaar."}
        {" · Zonnetijden Texel, bij benadering"}
      </p>
    </section>
  );
}

const styles = `
.dz-beach-weather{margin-top:16px;padding:20px 22px 15px;background:var(--dz-paper);border:1px solid var(--dz-line);border-radius:4px;color:var(--dz-ink)}
.dz-beach-weather-heading{margin-bottom:15px}
.dz-beach-weather-kicker{font-size:9px;letter-spacing:.18em;text-transform:uppercase;color:var(--dz-rust);font-weight:600;line-height:1.6}
.dz-beach-weather-heading h3{margin-top:3px;font-size:clamp(23px,3vw,30px);line-height:1.2}
.dz-beach-weather-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.dz-beach-weather-grid>div{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:8px 4px;border-left:1px solid var(--dz-line)}
.dz-beach-weather-grid>div:first-child{border-left:0}
.dz-beach-weather-grid svg{color:var(--dz-rust);margin-bottom:3px}
.dz-beach-weather-grid strong{font-family:Georgia,"Times New Roman",serif;font-weight:400;font-variant-numeric:tabular-nums;font-size:clamp(20px,3vw,27px);line-height:1.2}
.dz-beach-weather-grid span{color:var(--dz-muted);font-size:11px;line-height:1.4}
.dz-beach-weather-source{color:var(--dz-muted);font-size:10px;line-height:1.6;margin-top:12px!important;border-top:1px solid var(--dz-line);padding-top:10px}
.dz-beach-weather-source a{text-decoration:underline;text-underline-offset:2px}
@media(max-width:540px){.dz-beach-weather{padding:15px 12px 12px}.dz-beach-weather-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.dz-beach-weather-grid>div:nth-child(3){border-left:0}.dz-beach-weather-grid>div:nth-child(n+3){border-top:1px solid var(--dz-line);padding-top:12px}}
`;
