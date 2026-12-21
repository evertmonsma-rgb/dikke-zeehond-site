import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import ThemeToggle from "@/components/ThemeToggle";

type SeaPhase = "ready" | "playing" | "paused" | "ended";
type SeaDive = "rest" | "down" | "up";
type SeaFishData = { id: number; x: number; y: number; speed: number; direction: 1 | -1; golden: boolean };
type SeaPopup = { id: number; x: number; y: number; age: number; label: string; positive: boolean };
type SeaFrame = {
  elapsed: number;
  score: number;
  sealY: number;
  sealAngle: number;
  dive: SeaDive;
  cargo: "fish" | "gold" | null;
  fish: SeaFishData[];
  woodX: number;
  popups: SeaPopup[];
  nextPopup: number;
};

const SEA_ROUND_SECONDS = 30;
const SEA_RECORD_KEY = "dikke-zeehond-404-record-v1";
const SEA_SURFACE = 139;
const SEA_BOTTOM = 407;

function makeSeaFrame(): SeaFrame {
  return {
    elapsed: 0,
    score: 0,
    sealY: SEA_SURFACE,
    sealAngle: 0,
    dive: "rest",
    cargo: null,
    fish: [
      { id: 1, x: 110, y: 215, speed: 73, direction: 1, golden: false },
      { id: 2, x: 530, y: 218, speed: 61, direction: -1, golden: false },
      { id: 3, x: 38, y: 292, speed: 84, direction: 1, golden: false },
      { id: 4, x: 663, y: 291, speed: 66, direction: -1, golden: false },
      { id: 5, x: 205, y: 374, speed: 87, direction: 1, golden: true },
      { id: 6, x: 595, y: 373, speed: 54, direction: -1, golden: false },
    ],
    woodX: 48,
    popups: [],
    nextPopup: 1,
  };
}

function cloneSeaFrame(frame: SeaFrame): SeaFrame {
  return { ...frame, fish: frame.fish.map((fish) => ({ ...fish })), popups: frame.popups.map((popup) => ({ ...popup })) };
}

function moveSeaAngle(angle: number, target: number, seconds: number): number {
  const delta = target - angle;
  return angle + Math.sign(delta) * Math.min(Math.abs(delta), seconds * 630);
}

/** Fixed, small simulation steps keep catches reliable on slower phones. */
function advanceSea(frame: SeaFrame, seconds: number): string | null {
  let announcement: string | null = null;
  const duration = Math.min(Math.max(0, seconds), SEA_ROUND_SECONDS - frame.elapsed);
  if (!Number.isFinite(duration) || duration <= 0) return null;
  const endTime = Math.min(SEA_ROUND_SECONDS, frame.elapsed + duration);
  const steps = Math.max(1, Math.ceil(duration / (1 / 120)));
  const dt = duration / steps;
  for (let step = 0; step < steps; step += 1) {
    frame.elapsed = Math.min(SEA_ROUND_SECONDS, frame.elapsed + dt);
    for (const fish of frame.fish) {
      fish.x += fish.speed * fish.direction * dt;
      if (fish.direction === 1 && fish.x > 790) fish.x = -70;
      if (fish.direction === -1 && fish.x < -70) fish.x = 790;
    }
    frame.woodX += 47 * dt;
    if (frame.woodX > 805) frame.woodX = -85;

    if (frame.dive === "down") {
      frame.sealY = Math.min(SEA_BOTTOM, frame.sealY + 270 * dt);
      frame.sealAngle = moveSeaAngle(frame.sealAngle, 180, dt);
      // The centre of the snout moves toward the next fish, not the tail.
      const snoutY = frame.sealY + 28;
      const caught = frame.fish.find((fish) => Math.abs(fish.x - 360) < 38 && Math.abs(fish.y - snoutY) < 23);
      if (caught) {
        const points = caught.golden ? 3 : 1;
        frame.score += points;
        frame.cargo = caught.golden ? "gold" : "fish";
        frame.popups.push({ id: frame.nextPopup++, x: 405, y: caught.y - 16, age: 0, label: `+${points}`, positive: true });
        caught.x = caught.direction === 1 ? -75 : 795;
        frame.dive = "up";
        announcement = `${caught.golden ? "Een gouden visje! Drie punten." : "Beet! Eén punt."} Je score is ${frame.score}.`;
      } else if (Math.abs(frame.woodX - 360) < 48 && Math.abs(338 - snoutY) < 23) {
        const penalty = frame.score > 0 ? 1 : 0;
        frame.score = Math.max(0, frame.score - 1);
        frame.cargo = null;
        frame.dive = "up";
        frame.popups.push({ id: frame.nextPopup++, x: 405, y: 320, age: 0, label: penalty ? "−1" : "Oeps", positive: false });
        announcement = `Drijfhout! ${penalty ? "Eén punt eraf." : "Volgende keer een visje."} Je score is ${frame.score}.`;
      } else if (frame.sealY >= SEA_BOTTOM) {
        frame.dive = "up";
        frame.cargo = null;
      }
    } else if (frame.dive === "up") {
      frame.sealY = Math.max(SEA_SURFACE, frame.sealY - 355 * dt);
      frame.sealAngle = moveSeaAngle(frame.sealAngle, 0, dt);
      if (frame.sealY <= SEA_SURFACE) {
        frame.dive = "rest";
        frame.cargo = null;
        frame.sealAngle = 0;
      }
    }
    for (const popup of frame.popups) popup.age += dt;
    frame.popups = frame.popups.filter((popup) => popup.age < 1.15);
  }
  // Avoid substep rounding leaving the timer a fraction below exactly 30.
  frame.elapsed = endTime;
  return announcement;
}

function SeaFish({ x, y, direction, golden, scale = 1 }: { x: number; y: number; direction: 1 | -1; golden: boolean; scale?: number }) {
  const body = golden ? "#dfbd75" : "#d2d7be";
  return (
    <g transform={`translate(${x} ${y}) scale(${direction * scale} ${scale})`}>
      <path d="M-20 0 -41-17 -41 17Z" fill={body} opacity=".8" />
      <path d="M-23 0Q-5-23 23-5L31 0 23 5Q-5 23-23 0Z" fill={body} />
      <path d="M-7-12 3-24 13-13" fill={body} opacity=".75" />
      <path d="M-9 5Q3 13 13 6" fill="none" stroke={golden ? "#b59151" : "#b1b9a2"} strokeWidth="2" />
      <circle cx="19" cy="-2" r="3" fill="#253c34" />
      <circle cx="20" cy="-3" r=".8" fill="#fff9e9" />
      {golden && <path d="M0-8 4-2 0 5-4-2Z" fill="#fff4cb" opacity=".85" />}
    </g>
  );
}

function DivingSeal({ y, angle, cargo }: { y: number; angle: number; cargo: SeaFrame["cargo"] }) {
  return (
    <g transform={`translate(360 ${y}) rotate(${angle})`}>
      <path d="M-7 32Q-35 47-27 56-10 57 0 42 13 57 29 55 35 46 8 32Z" fill="#a4ada1" />
      <path d="M-24-18Q-40 1-27 31-20 43 0 43 20 43 28 27 38 0 24-19Z" fill="#bdc3b4" />
      <ellipse cx="0" cy="4" rx="21" ry="31" fill="#d4d7c7" />
      <path d="M-23-1Q-47 7-43 21-32 25-18 10" fill="#9da99c" />
      <path d="M24 0Q45 9 42 22 30 25 18 10" fill="#9da99c" />
      <path d="M-29-18Q-31-45 0-46 31-45 29-18 24 1 0 0-24 1-29-18Z" fill="#c7cdbc" />
      <path d="M-21-19Q-20-9-6-10M21-19Q20-9 6-10" fill="none" stroke="#b2bdac" strokeWidth="1.7" />
      <ellipse cx="-10" cy="-26" rx="3.5" ry="4.3" fill="#2e3b32" />
      <ellipse cx="10" cy="-26" rx="3.5" ry="4.3" fill="#2e3b32" />
      <circle cx="-9" cy="-28" r="1.1" fill="#f7f2e7" />
      <circle cx="11" cy="-28" r="1.1" fill="#f7f2e7" />
      <ellipse cx="-7" cy="-14" rx="10" ry="7" fill="#eee9d9" />
      <ellipse cx="7" cy="-14" rx="10" ry="7" fill="#eee9d9" />
      <path d="M-5-18Q0-22 5-18L0-13Z" fill="#3b453a" />
      <path d="M0-13V-9M-12-15-35-20M-12-11-36-10M12-15 35-20M12-11 36-10" stroke="#56604f" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="-7" cy="-12" r="1" fill="#87927f" />
      <circle cx="7" cy="-12" r="1" fill="#87927f" />
      {cargo && <SeaFish x={0} y={-5} direction={1} golden={cargo === "gold"} scale={0.48} />}
    </g>
  );
}

export function SealGame() {
  const rawId = useId();
  const id = `dz404-sea-${rawId.replace(/:/g, "")}`;
  const rootRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLButtonElement | null>(null);
  const overlayActionRef = useRef<HTMLButtonElement | null>(null);
  const engineRef = useRef<SeaFrame>(makeSeaFrame());
  const phaseRef = useRef<SeaPhase>("ready");
  const recordRef = useRef(0);
  const focusStageRef = useRef(false);
  const focusOverlayRef = useRef(false);
  const [frame, setFrame] = useState<SeaFrame>(() => cloneSeaFrame(engineRef.current));
  const [phase, setPhase] = useState<SeaPhase>("ready");
  const [record, setRecord] = useState(0);
  const [newRecord, setNewRecord] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [announcement, setAnnouncement] = useState("Klaar voor een duik? Start het spel wanneer je wilt.");

  function changePhase(next: SeaPhase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function startRound() {
    engineRef.current = makeSeaFrame();
    setFrame(cloneSeaFrame(engineRef.current));
    setNewRecord(false);
    setAnnouncement("Het spel is begonnen. Je hebt dertig seconden. Tik op het water of druk op spatie om te duiken.");
    focusStageRef.current = true;
    focusOverlayRef.current = false;
    changePhase("playing");
  }

  function resumeRound() {
    setAnnouncement("We duiken weer verder.");
    focusStageRef.current = true;
    focusOverlayRef.current = false;
    changePhase("playing");
  }

  function dive() {
    if (phaseRef.current !== "playing" || engineRef.current.dive !== "rest") return;
    engineRef.current.dive = "down";
    setFrame(cloneSeaFrame(engineRef.current));
  }

  function pauseRound() {
    if (phaseRef.current !== "playing") return;
    focusOverlayRef.current = true;
    changePhase("paused");
    setAnnouncement("Het spel staat op pauze. Kies Verder spelen om door te gaan.");
  }

  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && phaseRef.current === "playing") {
      event.preventDefault();
      pauseRound();
      return;
    }
    // Buttons keep their native Space/Enter behaviour. Never capture page-wide scrolling.
    const target = event.target as HTMLElement;
    if ((event.code === "Space" || event.key === " ") && !target.closest("button,a,input,textarea,select,[contenteditable=true]")) {
      if (phaseRef.current === "playing") {
        event.preventDefault();
        if (!event.repeat) dive();
      }
    }
  }

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotionPreference = () => setReducedMotion(motionPreference.matches);
    onMotionPreference();
    motionPreference.addEventListener("change", onMotionPreference);
    try {
      const stored = Number(window.localStorage.getItem(SEA_RECORD_KEY));
      if (Number.isFinite(stored) && stored > 0 && stored <= 10000) {
        recordRef.current = Math.floor(stored);
        setRecord(recordRef.current);
      }
    } catch { /* The game also works when storage is disabled. */ }

    const pauseForVisibility = () => {
      // Automatic pauses should never pull focus back into an off-screen game.
      focusOverlayRef.current = false;
      if (phaseRef.current !== "playing") return;
      phaseRef.current = "paused";
      setPhase("paused");
      setAnnouncement("Even gepauzeerd. Kies Verder spelen wanneer je terug bent.");
    };
    const onVisibilityChange = () => { if (document.hidden) pauseForVisibility(); };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", pauseForVisibility);
    const observer = typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(([entry]) => { if (entry && !entry.isIntersecting) pauseForVisibility(); }, { threshold: 0 })
      : null;
    if (stageRef.current) observer?.observe(stageRef.current);
    return () => {
      motionPreference.removeEventListener("change", onMotionPreference);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", pauseForVisibility);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if ((phase === "paused" || phase === "ended") && focusOverlayRef.current) {
      focusOverlayRef.current = false;
      if (!document.hidden && document.hasFocus()) {
        overlayActionRef.current?.focus({ preventScroll: true });
      }
    }
  }, [phase]);

  useEffect(() => {
    if (phase !== "playing") return;
    if (focusStageRef.current) {
      stageRef.current?.focus({ preventScroll: true });
      focusStageRef.current = false;
    }
    let handle = 0;
    let previous: number | null = null;
    let paintedAt = 0;
    const tick = (now: number) => {
      if (phaseRef.current !== "playing") return;
      // Keep the 30-second round accurate on slower devices. The simulation
      // divides this elapsed time into small steps and caps it at round-end.
      const delta = previous === null ? 0 : Math.max((now - previous) / 1000, 0);
      previous = now;
      const state = engineRef.current;
      const message = advanceSea(state, delta);
      if (message) setAnnouncement(message);
      // 30 visual updates per second is plenty for this deliberately gentle game.
      if (now - paintedAt >= 1000 / 30 || state.elapsed >= SEA_ROUND_SECONDS) {
        paintedAt = now;
        setFrame(cloneSeaFrame(state));
      }
      if (state.elapsed >= SEA_ROUND_SECONDS) {
        const improved = state.score > recordRef.current;
        if (improved) {
          recordRef.current = state.score;
          setRecord(state.score);
          setNewRecord(true);
          try { window.localStorage.setItem(SEA_RECORD_KEY, String(state.score)); } catch { /* Optional, local-only record. */ }
        }
        focusOverlayRef.current = Boolean(rootRef.current?.contains(document.activeElement));
        phaseRef.current = "ended";
        setPhase("ended");
        setAnnouncement(`Tijd! Je hebt ${state.score} ${state.score === 1 ? "punt" : "punten"}.${improved ? " Een nieuw record!" : ""}`);
        return;
      }
      handle = window.requestAnimationFrame(tick);
    };
    handle = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(handle);
  }, [phase]);

  const secondsLeft = Math.max(0, Math.ceil(SEA_ROUND_SECONDS - frame.elapsed));
  const diving = frame.dive !== "rest";
  const wave = phase === "ready" || reducedMotion ? 0 : Math.sin(frame.elapsed * 1.6) * 3;
  const instructionId = `${id}-instructions`;

  return (
    <section ref={rootRef} className="dz404-game-shell" aria-label="Vang een visje: een spelletje met onze zeehond" onKeyDown={handleKeys}>
      <div className="dz404-game-hud">
        <div><span className="dz404-game-stat-label">Je vangst</span><strong>{String(frame.score).padStart(2, "0")}<span> punten</span></strong></div>
        <div className="dz404-game-clock"><span className="dz404-game-stat-label">Nog even</span><strong>{`0:${String(secondsLeft).padStart(2, "0")}`}</strong></div>
        <div className="dz404-game-record"><span className="dz404-game-stat-label">Jouw record</span><strong>{String(record).padStart(2, "0")}<span> punten</span></strong></div>
      </div>

      <div className="dz404-game-board">
        <button ref={stageRef} type="button" className="dz404-game-stage" onClick={dive} disabled={phase !== "playing"} aria-disabled={phase === "playing" && diving ? true : undefined} aria-label={diving ? "De zeehond is aan het duiken" : "Duik naar een visje"} aria-describedby={instructionId}>
          <svg viewBox="0 0 720 470" aria-hidden="true" focusable="false">
            <defs>
              <linearGradient id={`${id}-water`} x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stopColor="#637e6b" /><stop offset=".55" stopColor="#3c6252" /><stop offset="1" stopColor="#263f36" /></linearGradient>
              <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eee8dc" /><stop offset="1" stopColor="#dce0cf" /></linearGradient>
            </defs>
            <rect width="720" height="470" fill={`url(#${id}-sky)`} />
            <circle cx="605" cy="59" r="29" fill="#f9f2d9" opacity=".82" />
            <path d="M0 121Q61 102 106 108T218 124L227 145H0Z" fill="#c9cdb6" />
            <path d="M0 126Q67 116 122 128T220 136H0Z" fill="#adb9a2" />
            <path d="M514 77q11-10 22 0m0 0q11-10 22 0M563 42q7-7 14 0m0 0q7-7 14 0" fill="none" stroke="#7c8a75" strokeWidth="2" strokeLinecap="round" />
            <path d="M55 115h117M77 115v28M141 115v27" fill="none" stroke="#7c7862" strokeWidth="5" />
            <rect y="132" width="720" height="338" fill={`url(#${id}-water)`} />
            <path d={`M0 133Q60 ${127 + wave} 120 133T240 133T360 133T480 133T600 133T720 133`} fill="none" stroke="#a8b8a0" strokeWidth="5" opacity=".7" />
            <g fill="none" stroke="#8ca88b" opacity=".16" strokeWidth="2">
              <path d={`M-30 ${185 + wave}Q80 171 170 184T370 184T570 184T770 184`} />
              <path d={`M-20 ${269 - wave}Q70 252 170 264T370 264T570 264T770 264`} />
              <path d={`M-40 ${354 + wave}Q70 340 170 351T370 351T570 351T770 351`} />
              <path d="M-30 426Q80 412 170 425T370 425T570 425T770 425" />
            </g>
            <g fill="none" stroke="#a6bba0" strokeWidth="2" opacity=".36">
              <circle cx="78" cy="324" r="4" /><circle cx="83" cy="305" r="2" /><circle cx="644" cy="226" r="3" /><circle cx="650" cy="209" r="2" />
            </g>
            <path d="M0 466Q98 445 207 463T432 459T720 456V470H0Z" fill="#64735b" opacity=".5" />
            <g stroke="#8a9875" fill="none" strokeWidth="4" strokeLinecap="round" opacity=".47">
              <path d="M51 470Q35 448 47 421M58 470Q76 444 68 432M63 470Q57 448 61 414M669 470Q649 446 662 428M678 470Q698 449 686 417" />
            </g>
            {frame.fish.map((fish) => <SeaFish key={fish.id} x={fish.x} y={fish.y} direction={fish.direction} golden={fish.golden} />)}
            <g transform={`translate(${frame.woodX} 338) rotate(-13)`}>
              <path d="M-32-9Q-36-3-30 8L24 9 34 3 28-8Z" fill="#a38b67" />
              <path d="M-23-3 19-1M-15 4 25 4M10-7 16-18 22-18 20-6" fill="none" stroke="#c2ab83" strokeWidth="3" strokeLinecap="round" />
              <path d="M-31-7-24 5M27-6 28 5" fill="none" stroke="#7f7056" strokeWidth="2" />
            </g>
            {frame.dive === "rest" && <ellipse cx="360" cy="156" rx="49" ry="8" fill="#223f33" opacity=".16" />}
            <DivingSeal y={frame.sealY} angle={frame.sealAngle} cargo={frame.cargo} />
            {frame.dive === "rest" && <path d="M307 159Q331 163 348 160M377 160Q394 163 413 157" fill="none" stroke="#b7c8ab" opacity=".65" strokeWidth="2" strokeLinecap="round" />}
            {frame.popups.map((popup) => <text key={popup.id} x={popup.x} y={reducedMotion ? popup.y : popup.y - popup.age * 29} opacity={Math.max(0, 1 - popup.age / 1.15)} fill={popup.positive ? "#fff0bd" : "#f6d8bc"} fontSize="28" fontWeight="600" fontFamily="Arial, sans-serif">{popup.label}</text>)}
          </svg>
        </button>

        {phase !== "playing" && (
          <div className={`dz404-game-overlay dz404-game-overlay-${phase}`}>
            <div className="dz404-game-overlay-content">
              <span className="dz404-game-eyebrow">{phase === "ready" ? "Een kleine strandpauze" : phase === "paused" ? "De visjes wachten wel" : newRecord ? "Een nieuw record" : "De vangst is binnen"}</span>
              <h3>{phase === "ready" ? "Duik je mee?" : phase === "paused" ? "Even op adem." : frame.score > 0 ? "Lekker gevangen." : "Bijna beet."}</h3>
              <p>{phase === "ready" ? "Help onze zeehond aan een visje. Je hebt 30 seconden." : phase === "paused" ? "Je tijd staat stil. Speel verder wanneer je wilt." : <><strong>{frame.score} {frame.score === 1 ? "punt" : "punten"}</strong> · Nog één duik dan?</>}</p>
              <button ref={overlayActionRef} type="button" className="dz404-game-start" onClick={phase === "paused" ? resumeRound : startRound}>
                {phase === "ready" ? "Start het spel" : phase === "paused" ? "Verder spelen" : "Nog een rondje"}
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="dz404-game-bottom">
        <div className="dz404-game-controls">
          {phase === "playing" ? <>
            <button type="button" className="dz404-game-dive" onClick={dive} aria-disabled={diving ? true : undefined} aria-describedby={instructionId}>
              {diving ? "Even onder water…" : "Duik naar een visje"}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 5v14m-6-6 6 6 6-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <button type="button" className="dz404-game-pause" onClick={pauseRound} aria-label="Pauzeer het spel"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg><span>Pauze</span></button>
          </> : <p className="dz404-game-waiting">{phase === "ended" ? "Een strandpauze kan altijd nog een keer." : phase === "paused" ? "Niets aan de hand. De zee loopt niet weg." : "Geen haast. Alleen een beetje goede timing."}</p>}
        </div>
        <p id={instructionId} className="dz404-game-instructions"><span>Tik op het water of druk op <kbd>spatie</kbd> om te duiken.</span><span>Vis +1 · gouden vis +3 · drijfhout −1</span></p>
      </div>
      <span className="dz404-game-sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</span>
    </section>
  );
}

export const SEAL_GAME_CSS = `
.dz404-game-shell{width:100%;overflow:hidden;border:1px solid #d8d1c4;border-radius:8px;background:#fcfaf5;box-shadow:0 12px 40px rgba(48,56,45,.05);color:#30382d;font-family:"DM Sans",Arial,sans-serif}
.dz404-game-shell *{box-sizing:border-box}
.dz404-game-hud{display:grid;grid-template-columns:1fr .8fr 1fr;gap:12px;padding:22px 27px 20px;align-items:center}
.dz404-game-hud>div{display:flex;flex-direction:column;gap:5px}
.dz404-game-stat-label{font-size:10px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#6b6d5f}
.dz404-game-hud strong{font-size:24px;line-height:1;font-weight:500;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.dz404-game-hud strong span{font-size:10px;letter-spacing:0;font-weight:400;color:#6b6d5f}
.dz404-game-clock{text-align:center;border-left:1px solid #e6e0d4;border-right:1px solid #e6e0d4}
.dz404-game-record{text-align:right}
.dz404-game-board{position:relative;isolation:isolate;overflow:hidden;background:#3c6252;aspect-ratio:720/470}
.dz404-game-stage{appearance:none;display:block;width:100%;height:100%;padding:0;margin:0;border:0;border-radius:0;background:transparent;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.dz404-game-stage:disabled{opacity:1;cursor:default}
.dz404-game-stage svg{display:block;width:100%;height:auto;pointer-events:none}
.dz404-game-shell .dz404-game-stage:focus-visible{outline:3px solid #f1d899;outline-offset:-6px}
.dz404-game-overlay{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;background:linear-gradient(180deg,rgba(26,45,36,.03) 0%,rgba(26,45,36,.12) 34%,rgba(26,45,36,.62) 100%);color:#fcf8ed;text-align:center}
.dz404-game-overlay-content{padding-top:76px;width:min(100%,360px);text-shadow:0 1px 14px rgba(23,39,29,.2)}
.dz404-game-eyebrow{display:block;font-size:10px;font-weight:500;letter-spacing:.18em;text-transform:uppercase;color:#e3e5d4}
.dz404-game-overlay h3{margin:11px 0 10px!important;font:400 clamp(27px,3vw,37px)/1.12 Georgia,"Times New Roman",serif!important;letter-spacing:-.035em!important;color:#fff9ed!important}
.dz404-game-overlay p{max-width:290px;margin:0 auto 20px!important;color:#f0f0e2!important;font-size:13px!important;line-height:1.55!important}
.dz404-game-overlay p strong{font-weight:600}
.dz404-game-start,.dz404-game-dive,.dz404-game-pause{font-family:inherit;appearance:none;cursor:pointer;touch-action:manipulation;transition:background .18s ease,transform .18s ease;display:inline-flex;align-items:center;justify-content:center;gap:13px;text-decoration:none}
.dz404-game-start{border:1px solid #f7f2e7;background:#f7f2e7;border-radius:4px;padding:13px 20px;min-height:47px;font-size:12px;font-weight:500;line-height:1.3;color:#30382d;text-shadow:none}
.dz404-game-start:hover{background:#e8dfca;border-color:#e8dfca}
.dz404-game-start:focus-visible,.dz404-game-dive:focus-visible,.dz404-game-pause:focus-visible{outline:3px solid #b26746;outline-offset:4px}
.dz404-game-bottom{padding:18px 24px 20px}
.dz404-game-controls{min-height:46px;display:flex;align-items:center;justify-content:space-between;gap:14px}
.dz404-game-dive{min-height:46px;border:1px solid #343e30;border-radius:4px;background:#343e30;color:#f6f2ea;padding:11px 17px;font-size:12px;font-weight:500;line-height:1.3;flex:1;max-width:290px}
.dz404-game-dive:hover{background:#46533f}
.dz404-game-dive[aria-disabled=true]{background:#e8e9df;border-color:#e0e1d6;color:#67715f;cursor:default}
.dz404-game-pause{min-height:44px;background:transparent;border:0;color:#606956;padding:8px 0;font-size:11px;gap:7px}
.dz404-game-pause:hover{color:#30382d}
.dz404-game-waiting{margin:0!important;font-size:12px!important;line-height:1.5!important;color:#686b5c!important}
.dz404-game-instructions{display:flex;flex-direction:column;gap:5px;margin:12px 0 0!important;font-size:10px!important;line-height:1.5!important;color:#747669!important;letter-spacing:.005em}
.dz404-game-instructions kbd{font-family:inherit;font-size:9px;border:1px solid #dddccf;border-radius:3px;background:#f7f5ed;padding:1px 4px;color:#686e5b}
.dz404-game-sr-only{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important;border:0!important}
@media(max-width:600px){.dz404-game-hud{padding:17px 19px 16px;gap:8px}.dz404-game-stat-label{font-size:9px;letter-spacing:.1em}.dz404-game-hud strong{font-size:23px}.dz404-game-hud strong span{font-size:9px}.dz404-game-overlay{padding:14px}.dz404-game-overlay-content{padding-top:47px}.dz404-game-overlay h3{font-size:29px!important;margin:9px 0 7px!important}.dz404-game-eyebrow{font-size:8px;letter-spacing:.15em}.dz404-game-overlay p{font-size:11px!important;max-width:245px;margin-bottom:12px!important}.dz404-game-start{min-height:44px;padding:10px 16px;font-size:11px}.dz404-game-bottom{padding:14px 18px 17px}.dz404-game-dive{font-size:11px}.dz404-game-instructions{font-size:9px!important;gap:4px}.dz404-game-waiting{font-size:11px!important}}
@media(max-width:360px){.dz404-game-overlay-content{padding-top:35px}.dz404-game-overlay h3{font-size:25px!important}.dz404-game-overlay p{font-size:10px!important;max-width:220px}.dz404-game-eyebrow{font-size:7px}.dz404-game-hud strong span{display:none}.dz404-game-hud{padding-inline:15px}.dz404-game-bottom{padding-inline:15px}.dz404-game-pause span{display:none}}
@media(prefers-reduced-motion:reduce){.dz404-game-start,.dz404-game-dive,.dz404-game-pause{transition:none}}
`;


/**
 * Dikke Zeehond — 404 / Even van koers.
 * Standalone React page. No router, game library or remote asset required.
 * The existing router should render <NotFound /> for unmatched page routes.
 */

const DZ404_LINKS = {
  home: "/",
  menu: "/#menu",
  webcam: "/#webcam",
  contact: "/#contact",
};

const DZ404_LOGO = "data:image/svg+xml;base64,PHN2ZyBpZD0iTGFhZ18xIiBkYXRhLW5hbWU9IkxhYWcgMSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIiB2aWV3Qm94PSIwIDAgMjA3Ljc1IDIzOS40Ij48ZGVmcz48c3R5bGU+LmNscy0xe2ZpbGw6Izg0NzU0ZTt9PC9zdHlsZT48L2RlZnM+PHBhdGggY2xhc3M9ImNscy0xIiBkPSJNMzI1LjE1LDQ5MC4wNWEyMi42MSwyMi42MSwwLDAsMSw4LDMuNDksMi40LDIuNCwwLDAsMSwuNzIsMS4zMywyMywyMywwLDAsMCw0LjU4LDguODcsMjksMjksMCwwLDAsMy4xMywyLjk0LDMuMzgsMy4zOCwwLDAsMCwxLjE2LjU2Yy44Ni4yNywxLjQ3LS4wNSwxLjU1LS45NWE2LjU1LDYuNTUsMCwwLDAtLjE2LTIuNjlBMjMuNDUsMjMuNDUsMCwwLDAsMzQyLDQ5OWEyNC44NiwyNC44NiwwLDAsMC03LjA4LTcuMjYsMjUuNTQsMjUuNTQsMCwwLDAtMTQtNC40OCw2LjgyLDYuODIsMCwwLDAtMSwwLDMsMywwLDAsMC0uNTYuMTZjLS4wNS42MS0uMTUsMS4yNi0uMTUsMS45MSwwLDYsMCwxMS44OSwwLDE3Ljg0YTEzLjQ3LDEzLjQ3LDAsMCwxLS4xMSwyLDQuMDUsNC4wNSwwLDAsMS03Ljg5LDAsOS44Miw5LjgyLDAsMCwxLS4xMS0xLjcycTAtMjEuNzIsMC00My40NWE5LjcyLDkuNzIsMCwwLDEsLjA4LTEuNDMsNCw0LDAsMCwxLDgsMCwxNC4zOSwxNC4zOSwwLDAsMSwuMDksMS44NnYxMi4zOGE1LjE1LDUuMTUsMCwwLDAsLjA4LDEuNDJjLjA5LjMuNDUuNy43MS43MiwxLjk1LjE3LDMuOTEuMjYsNS45NS4zOC4xNy0uMzkuMzYtLjc3LjQ5LTEuMTYsNC42OS0xMy45LDE0LjQ0LTIyLjIyLDI4LjQ1LTI1Ljg4QTUyLjQ2LDUyLjQ2LDAsMCwxLDM3MS43MSw0NTFhNDkuMzksNDkuMzksMCwwLDEsMjAuNTksNS43MywyNi44NiwyNi44NiwwLDAsMSw4LjYxLDcuMDcsNC4yNSw0LjI1LDAsMCwxLC44Myw0LjMsNCw0LDAsMCwxLTYuNzYsMS40MWMtNC43Ni01Ljg2LTExLjM4LTgtMTguMzUtOS41MWE0MS42Nyw0MS42NywwLDAsMC0xMC44Ni0uODZjLTcuOC40MS0xNS4xNCwyLjI2LTIxLjQ4LDcuMWEyOS4xNSwyOS4xNSwwLDAsMC0xMCwxNC4xM2MtLjQyLDEuMjQtLjM4LDEuMzkuODcsMmEzMy45LDMzLjksMCwwLDEsMTMuMiwxMS40OCwyMi4yMSwyMi4yMSwwLDAsMSwzLjkyLDguNzIsMTMsMTMsMCwwLDEtLjQyLDcuMDlBOSw5LDAsMCwxLDM0MSw1MTUuM2ExNC4yOCwxNC4yOCwwLDAsMS02LjM0LTMuNTMsMzAuMiwzMC4yLDAsMCwxLTkuMzYtMTcuODZBOS4xNyw5LjE3LDAsMCwxLDMyNS4xNSw0OTAuMDVaIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtMTk0LjI2IC0zMDEuMjIpIi8+PHBhdGggY2xhc3M9ImNscy0xIiBkPSJNMjc3LjY5LDQ4OS45M2ExOS45LDE5LjksMCwwLDEsMi41My43N2MxLjY2Ljc1LDMuMjcsMS41OSw0LjkxLDIuMzlhMi44OSwyLjg5LDAsMCwxLDEuNjEsMi4wNSwyMS42OCwyMS42OCwwLDAsMCw0LjEsOC4xNiwyNy4yLDI3LjIsMCwwLDAsMi44LDIuODgsNS44Nyw1Ljg3LDAsMCwwLDEuNzMsMWMxLC40LDEuNTYuMDUsMS43MS0xYTcuMzUsNy4zNSwwLDAsMC0uNDMtMy41MywxOC4yLDE4LjIsMCwwLDAtMi44OC01LjEyLDI3LjgyLDI3LjgyLDAsMCwwLTgtNywyNC44NywyNC44NywwLDAsMC03LjU3LTIuNjNjLTEuNTgtLjMyLTMuMjItLjQyLTQuODMtLjU5YTcuNzEsNy43MSwwLDAsMC0xLjI2LjFjMCwuNy0uMTUsMS4zNi0uMTUsMiwwLDUuOSwwLDExLjgsMCwxNy43YTE0LjQ3LDE0LjQ3LDAsMCwxLS4wOCwxLjg3LDQsNCwwLDAsMS04LS4wNywxNC4yMiwxNC4yMiwwLDAsMS0uMDYtMS43M3EwLTIxLjM2LDAtNDIuNzRhMTQuMzksMTQuMzksMCwwLDEsLjA4LTEuODYsNCw0LDAsMCwxLDcuOTQtLjA3LDEyLjgxLDEyLjgxLDAsMCwxLC4xLDEuODZjMCw0LjE4LDAsOC4zNSwwLDEyLjUyLDAsLjY2LjA4LDEuMzIuMTIsMmw3LC41MWE5LjczLDkuNzMsMCwwLDAsLjQ2LTFjMy04LjI5LDguNDYtMTQuNjIsMTUuNjgtMTkuNTEsMS4yNy0uODYsMi42My0xLjU3LDMuOTMtMi4zOWE0LjEsNC4xLDAsMSwxLDQuMjIsN2MtMS4zNi44OS0yLjgsMS42Ni00LjE0LDIuNTlhMzEsMzEsMCwwLDAtMTEuNDksMTMuODdjLS4yMS41My0uMzYsMS4wOC0uNTksMS43Ni40Mi4yNS44LjUyLDEuMjEuNzNBMzQuOTIsMzQuOTIsMCwwLDEsMzAyLDQ5NS4wOGExOS4wOCwxOS4wOCwwLDAsMSwzLjM1LDEwLDEwLjkzLDEwLjkzLDAsMCwxLTEuMjcsNS44M2MtMi4xNCwzLjc4LTUuNzEsNS4zNy0xMC4xMyw0LjQ3YTEzLjU2LDEzLjU2LDAsMCwxLTYuNTktMy42MywzMC4xOSwzMC4xOSwwLDAsMS05LjMzLTE4QzI3Ny45LDQ5Mi41NSwyNzcuODMsNDkxLjQxLDI3Ny42OSw0ODkuOTNaIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtMTk0LjI2IC0zMDEuMjIpIi8+PHBhdGggY2xhc3M9ImNscy0xIiBkPSJNMTk0LjI5LDQ4NS43YzAtNywwLTE0LDAtMjFhNS4zNyw1LjM3LDAsMCwxLDEuNi00LDQuNjUsNC42NSwwLDAsMSwzLjM0LTEuNDVjNi40MywwLDEyLjg4LS4zLDE5LjI3LjEzLDEwLjUuNywxOC43NSw1LjQ3LDIzLjQxLDE1LjE3LDYuNjUsMTMuODQuMzcsMzEuNDktMTYuNjYsMzYuNjNhMjcuMjYsMjcuMjYsMCwwLDEtNy45MywxLjE5Yy01Ljg1LDAtMTEuNy0uMDgtMTcuNTUsMGE1LjQyLDUuNDIsMCwwLDEtNS41LTUuNTNDMTk0LjM1LDQ5OS44LDE5NC4yOSw0OTIuNzUsMTk0LjI5LDQ4NS43Wm04LjkzLTE4LjE3Yy0uNDcsMS4yNC0uNTIsMzUuMDktLjA1LDM2LjU3LjM4LDAsLjguMDcsMS4yMy4wNyw0LDAsOCwuMDcsMTIuMDcsMGEyMi44NiwyMi44NiwwLDAsMCw4LTEuNDdjNi4yMy0yLjUxLDEwLjMyLTcsMTEuNDctMTMuNjRBMTcuMjIsMTcuMjIsMCwwLDAsMjI5LjcyLDQ3MmExOS45MSwxOS45MSwwLDAsMC0xMi42MS00LjQ3Yy00LjIyLS4xMS04LjQ0LDAtMTIuNjYsMEMyMDQsNDY3LjQ2LDIwMy42MSw0NjcuNTEsMjAzLjIyLDQ2Ny41M1oiIHRyYW5zZm9ybT0idHJhbnNsYXRlKC0xOTQuMjYgLTMwMS4yMikiLz48cGF0aCBjbGFzcz0iY2xzLTEiIGQ9Ik0yOTguMjEsMzAxLjIyYTYwLjYzLDYwLjYzLDAsMSwxLTYwLjcxLDYwLjI5QTYwLjU1LDYwLjU1LDAsMCwxLDI5OC4yMSwzMDEuMjJaTTI5OC4wNyw0MjBBNTguMTUsNTguMTUsMCwxLDAsMjQwLDM2Miw1OC4xMyw1OC4xMywwLDAsMCwyOTguMDcsNDIwWiIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoLTE5NC4yNiAtMzAxLjIyKSIvPjxwYXRoIGNsYXNzPSJjbHMtMSIgZD0iTTM2Mi44NSw0OTMuODZhNy4xNyw3LjE3LDAsMCwwLC44NywzLjY5QTEwLjczLDEwLjczLDAsMCwwLDM3NCw1MDQuMTRhMTAuNDYsMTAuNDYsMCwwLDAsOC4zNC00LjY3Yy4zMy0uNDYuNTktMSwuOS0xLjQ2YTQuMjQsNC4yNCwwLDAsMSw1LjU1LTEuNTQsNC4xMyw0LjEzLDAsMCwxLDEuNTgsNS42MmMtMy44Miw2LjY5LTkuNDYsMTAuNDUtMTcuMzIsMTAuMzNhMTguMDcsMTguMDcsMCwwLDEtMTQuMzQtNy4zNiwyMC43NywyMC43NywwLDAsMSwxLjU1LTI3LjMzLDE4LjUsMTguNSwwLDAsMSwyNi4zNi0uMTksMjIuMywyMi4zLDAsMCwxLDYuMDksMTAuOSw0LjA1LDQuMDUsMCwwLDEtMy41Niw1LjMsMTIuOTEsMTIuOTEsMCwwLDEtMS44Ni4xMmgtMjQuNFptMTkuMjYtOC41LjEzLS4zOGExMC44MywxMC44MywwLDAsMC05Ljg0LTQuNThjLTMsLjIzLTYuNjcsMi42NC03LjQxLDVaIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtMTk0LjI2IC0zMDEuMjIpIi8+PHBhdGggY2xhc3M9ImNscy0xIiBkPSJNMjUwLjA4LDQ4NS43NHYtMjFjMC0uNTgsMC0xLjE2LDAtMS43M2E0LDQsMCwwLDEsOC0uNjUsOC4yNCw4LjI0LDAsMCwxLC4xOSwxLjg1cTAsMjEuNjQsMCw0My4yOGE4LDgsMCwwLDEtLjE3LDEuNyw0LDQsMCwwLDEtOC0uNjFjMC0uNTcsMC0xLjE1LDAtMS43MloiIHRyYW5zZm9ybT0idHJhbnNsYXRlKC0xOTQuMjYgLTMwMS4yMikiLz48cGF0aCBjbGFzcz0iY2xzLTEiIGQ9Ik0zNTUuMjUsNTQwLjFjLTEsLjUtMS41MywwLTIuMDktLjZsLTkuMDgtOS4yMWMtLjc4LS43OC0xLjU0LTEuNTgtMi4zMy0yLjM1LS4yOS0uMy0uNjMtLjU2LTEtLjg2LS41My41LS4zNywxLjA2LS4zOCwxLjU1LDAsMy4zNSwwLDYuNzEsMCwxMC4wNiwwLC41Mi40NCwxLjUtLjUyLDEuNDktLjc4LDAtLjQzLS45My0uNDQtMS40MywwLTMuOTMsMC03Ljg2LDAtMTEuNzl2LTEuMjRjLjkzLS42LDEuNTEtLjE2LDIuMDcuNDIsMi42MSwyLjY4LDUuMjQsNS4zNCw3Ljg2LDhxMS43NiwxLjgsMy41MywzLjU4Yy4zMy4zMy42OS42MiwxLC45NC42LS40OC40Mi0xLC40Mi0xLjU0LDAtMy4zNiwwLTYuNzEsMC0xMC4wN2E2LjE4LDYuMTgsMCwwLDEsLjA3LTEuMTQuNjIuNjIsMCwwLDEsLjQ2LS4zOWMuMTYsMCwuMzUuMjUuNDQuNDRhMS41MiwxLjUyLDAsMCwxLDAsLjU3djEyLjkzQTYsNiwwLDAsMSwzNTUuMjUsNTQwLjFaIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtMTk0LjI2IC0zMDEuMjIpIi8+PHBhdGggY2xhc3M9ImNscy0xIiBkPSJNMzE3LjQ3LDU0MC42MmExMS44MiwxMS44MiwwLDAsMS01LS45Miw2Ljg1LDYuODUsMCwwLDEtNC4zNS02LjY3LDYuOTQsNi45NCwwLDAsMSw0LjA5LTYuODUsOS4xNyw5LjE3LDAsMCwxLDQuMTQtMSwyNi41LDI2LjUsMCwwLDEsNSwuMzVjNS42NywxLjMyLDYuNzksNi4wOSw1LjQ1LDEwLjMxYTYuNDQsNi40NCwwLDAsMS0zLjgxLDMuODhBMTIuNzIsMTIuNzIsMCwwLDEsMzE3LjQ3LDU0MC42MlptLTguMjQtNy43MmE2LjA2LDYuMDYsMCwwLDAsNC44NCw2LjQxLDEzLjQsMTMuNCwwLDAsMCw2LjguMTRjMy40My0uNzksNS4yNi0zLDUuMjktNi4zNywwLTMuNjQtMS42My01LjgxLTUuMTgtNi43M2ExMy4yMSwxMy4yMSwwLDAsMC02LjI1LS4wOEMzMTEuMDYsNTI3LjA3LDMwOS4yMyw1MjkuMzEsMzA5LjIzLDUzMi45WiIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoLTE5NC4yNiAtMzAxLjIyKSIvPjxwYXRoIGNsYXNzPSJjbHMtMSIgZD0iTTM2OC41OCw1MjUuNjdjLjE1LS4xLjE4LS4xNS4yMi0uMTUsMy42My0uMTMsNy4yOC0uNDYsMTAuODcuMjRhNS45MSw1LjkxLDAsMCwxLDUuMSw1Ljg5LDEyLjUxLDEyLjUxLDAsMCwxLS4xNiwzLjU3Yy0uNzUsMy4zNi0zLDQuNjktNS45Myw1LTMuMTguMjgtNi40LjEtOS42MS4xMWExLjc3LDEuNzcsMCwwLDEtLjQ5LS4xOFptMSwxMy42NWExMS44LDExLjgsMCwwLDAsMS40Ni4xNmMyLjMsMCw0LjYtLjA1LDYuODktLjE5LDMuODMtLjI1LDUuOC0yLjM4LDUuODUtNi4yLDAtLjI0LDAtLjQ4LDAtLjcyLS4wOC0zLjU2LTIuMDgtNS43LTUuNjYtNS45My0yLjM5LS4xNC00Ljc4LS4xNy03LjE3LS4xOS0xLjM2LDAtMS40NS4xLTEuNDUsMS41cTAsNS4wOSwwLDEwLjE5QzM2OS40OCw1MzguMzYsMzY5LjUzLDUzOC43OCwzNjkuNTcsNTM5LjMyWiIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoLTE5NC4yNiAtMzAxLjIyKSIvPjxwYXRoIGNsYXNzPSJjbHMtMSIgZD0iTTI0Mi40NSw1MzIuMzljLS4zNC42NC0uOTIuNDYtMS40LjQ2LTIuNDQsMC00Ljg5LDAtNy4zNCwwLS41NiwwLTEuMTIuMDgtMS43OC4xM3Y2LjI1YTE0Ljc3LDE0Ljc3LDAsMCwwLDEuNjMuMThjMi42OSwwLDUuMzcsMCw4LjA2LDAsLjUsMCwxLC4wNiwxLjg1LjEyYTQuODcsNC44NywwLDAsMS0uNzguNzIsMS4yOCwxLjI4LDAsMCwxLS41NiwwSDIzMS42MmE3LjA5LDcuMDksMCwwLDEtLjgzLS4xMSwxNC41NywxNC41NywwLDAsMS0uMTctMy42N2MwLTEuMTksMC0yLjM5LDAtMy41OXYtNy4yNWMxLjIxLS4zNyw3LjkzLS41MiwxMS40OC0uM2E2LDYsMCwwLDEsMSwuMjNjLS4yOS44MS0uODguNjMtMS4zNS42NC0yLjY0LDAtNS4yOCwwLTcuOTIsMC0uNiwwLTEuMjEuMDktMS44Ny4xNXY1LjM4Yy42Mi4wNiwxLjE4LjE1LDEuNzQuMTZIMjQxQzI0MS40OCw1MzIsMjQyLDUzMS44NiwyNDIuNDUsNTMyLjM5WiIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoLTE5NC4yNiAtMzAxLjIyKSIvPjxwYXRoIGNsYXNzPSJjbHMtMSIgZD0iTTI1NS4zMiw1MjUuNDFjMy44MiwwLDcuNjgsMCwxMS41NSwwYTIuMTQsMi4xNCwwLDAsMSwuNjUuMjVjLS4zMS43Ny0uOS41OS0xLjM3LjYtMi42NCwwLTUuMjcsMC03LjkxLDAtLjYxLDAtMS4yMS4wOS0xLjg4LjE0djUuMzljLjYyLjA2LDEuMTguMTUsMS43NC4xNiwyLjQ0LDAsNC44OCwwLDcuMzMsMGExNC42MiwxNC42MiwwLDAsMSwxLjU3LjE3Yy0uMzguODctMSwuNjgtMS40NC42OC0yLjQ5LDAtNSwwLTcuNDgsMC0uNTUsMC0xLjExLjEtMS43Mi4xNnY2LjI2Yy42Ny4wNSwxLjI4LjE0LDEuODguMTVoNy45MWMuNDgsMCwxLjA2LS4xNCwxLjQxLjUzLS4xOS4xMi0uMzQuMjktLjQ5LjI5LTMuOTIsMC03Ljg0LDAtMTEuNzIsMEMyNTUsNTM5LjA5LDI1NSw1MjYuOTQsMjU1LjMyLDUyNS40MVoiIHRyYW5zZm9ybT0idHJhbnNsYXRlKC0xOTQuMjYgLTMwMS4yMikiLz48cGF0aCBjbGFzcz0iY2xzLTEiIGQ9Ik0yOTQuODcsNTMzLjE5Yy0xLjQ5LS4zOS0xMi41OC0uMzktMTQuMDksMHY2LjIxYzAsLjU0LS4wOCwxLS45Mi42OCwwLS4zOC0uMDgtLjgtLjA4LTEuMjIsMC00LDAtOCwwLTEyLjA3LDAtLjQ2LS4yOS0xLjI2LjQ4LTEuMjdzLjQ4Ljc4LjUsMS4yM2MwLDEuNjMsMCwzLjI1LDAsNWE5LjM3LDkuMzcsMCwwLDAsMS40NC4yMmMzLjc0LDAsNy40NywwLDExLjIxLDAsMS4zOCwwLDEuNDktLjEyLDEuNTItMS40NnMwLTIuNDksMC0zLjc0YTQuMTIsNC4xMiwwLDAsMSwuMTEtMSwuNTMuNTMsMCwwLDEsLjQtLjMxLjU1LjU1LDAsMCwxLC40Mi4yOCwyLjcxLDIuNzEsMCwwLDEsLjEuODVxMCw2LjE4LDAsMTIuMzZjMCwuNDQuMTgsMS4xNS0uNDUsMS4xOC0uNzksMC0uNTUtLjc1LS41Ny0xLjIyLDAtMS4zOCwwLTIuNzcsMC00LjE2QzI5NSw1MzQuMjksMjk0LjksNTMzLjc2LDI5NC44Nyw1MzMuMTlaIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtMTk0LjI2IC0zMDEuMjIpIi8+PHBhdGggY2xhc3M9ImNscy0xIiBkPSJNMjE4Ljg1LDU0MC4wNmEzLjYzLDMuNjMsMCwwLDEtLjc0LjI2LDg4LjQ4LDg4LjQ4LDAsMCwxLTEyLjItLjI2Yy0uMTktLjczLjQxLTEuMTEuNzktMS41NnE0LjU5LTUuMzQsOS4yLTEwLjY3Yy4zMS0uMzYuNTktLjc0LjktMS4xMy0uNDQtLjU2LTEtLjQxLTEuNDktLjQxLTIuNTQsMC01LjA4LDAtNy42MywwLS40OSwwLTEsLjE0LTEuNDUtLjM0LjIxLS43My43OC0uNTIsMS4yLS41MiwyLjY0LDAsNS4yNywwLDcuOTEsMGgzLjMxYy4xMy44NC0uNDMsMS4xNi0uNzgsMS41N3EtNC42OCw1LjQ2LTkuMzgsMTAuODljLS4zMy4zOS0uNjMuNzktMS4xNCwxLjQyLjg2LjA3LDEuNDEuMTUsMiwuMTUsMi42OSwwLDUuMzcsMCw4LjA2LDBhMTIuMDksMTIuMDksMCwwLDEsMS40Ni4xN1oiIHRyYW5zZm9ybT0idHJhbnNsYXRlKC0xOTQuMjYgLTMwMS4yMikiLz48cGF0aCBjbGFzcz0iY2xzLTEiIGQ9Ik0zNTIsMzYxLjg2Yy4xMywyOS43OS0yNC40LDUzLjg3LTUzLjg5LDUzLjgzYTU0LDU0LDAsMCwxLTUzLjgtNTRjMC0yOC4zMSwyMi42NC01My43NCw1My44Ni01My43NUE1My42Miw1My42MiwwLDAsMSwzNTIsMzYxLjg2Wm0tNTYuNjYsNDYuODhjLjM2LTEuMjUuMzYtOTIuNzQtLjA1LTk0LjE1YTEwLjc2LDEwLjc2LDAsMCwwLTEuNSwwYy0yLjQ2LjM1LTQuOTQuNjItNy4zNywxLjEzQTQ3LjA5LDQ3LjA5LDAsMCwwLDI1MCwzNTQuODdhNC44MSw0LjgxLDAsMCwwLS4wOCwyLjcybDMuNzMuMTd2Ny44OWwtNCwuMjRhNDcuNTgsNDcuNTgsMCwwLDAsMTYsMzEuNDFDMjc1LjY0LDQwNi4yMSwyODkuMDgsNDA5LjI2LDI5NS4zMSw0MDguNzRaTTMzNiwzNDkuNTZsLTEuMzcuODJxLTE2LjE4LDkuMzYtMzIuMzgsMTguN2EyLjYxLDIuNjEsMCwwLDAtMS41NSwyLjU5YzAsMTEuOCwwLDIzLjYsMCwzNS40LDAsLjU2LjA5LDEuMTMuMTQsMS44MmExMC44NiwxMC44NiwwLDAsMCwxLjUyLDAsNjkuNTYsNjkuNTYsMCwwLDAsNy45My0xLjIxcTI1LjkyLTYuNzQsMzQuMzQtMzIuMjFhMTQuMjQsMTQuMjQsMCwwLDAsLjMtMS41NUgzMzYuMUEzOS4wOSwzOS4wOSwwLDAsMSwzMjYsMzg5LjY0YTM4LjI1LDM4LjI1LDAsMCwxLTE2LjUzLDkuMjl2LTEuNTljMC02LjYyLDAtMTMuMjQsMC0xOS44NiwwLTMtLjQ5LTIuMTksMi4xOC0zLjc0cTE2LjUtOS41MywzMy0xOWMxLjM3LS43OSwxLjM4LS44LDEuMDgtMi4yMWE0Ni42MSw0Ni42MSwwLDAsMC0yMC43MS0zMC40NCw0Ny4xNCw0Ny4xNCwwLDAsMC0yMS41Mi03LjQyLDI2LjExLDI2LjExLDAsMCwwLTIuNjcsMGMtLjA1LjYxLS4xNCwxLjEyLS4xNCwxLjYzcTAsMTUuOTIsMCwzMS44MWExMywxMywwLDAsMCwuMTYsMS40NiwzMi42MywzMi42MywwLDAsMCw4LjU5LS4xMVYzMjQuNzhjMy4zNi4xOSwxMC4yNywzLjY4LDE0LjcsNy40MkEzOC40NCwzOC40NCwwLDAsMSwzMzYsMzQ5LjU2WiIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoLTE5NC4yNiAtMzAxLjIyKSIvPjxwYXRoIGNsYXNzPSJjbHMtMSIgZD0iTTI4Ni43MSwzOTljLTEuNjgtLjU5LTMuMTgtMS4wNS00LjYzLTEuNjZhMzguMTcsMzguMTcsMCwwLDEtMTguOTQtMTYuOTMsNC43OCw0Ljc4LDAsMCwxLS42Mi0yLjQ1cTAtMTYuMiwwLTMyLjM4YTQuODEsNC44MSwwLDAsMSwuNjEtMi40NiwzOC4xNiwzOC4xNiwwLDAsMSwyMi0xOC4wOGMuNDUtLjE0LjkxLS4yNSwxLjMtLjM2bC4yMS4xMmEuMjEuMjEsMCwwLDEsLjA3LjEycTAsMzYuNTQuMDcsNzMuMDlDMjg2LjgxLDM5OC4yMywyODYuNzYsMzk4LjQ3LDI4Ni43MSwzOTlaIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtMTk0LjI2IC0zMDEuMjIpIi8+PC9zdmc+";

function Dz404Arrow({ direction = "right" }: { direction?: "right" | "left" }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"
      style={direction === "left" ? { transform: "rotate(180deg)" } : undefined}>
      <path d="M4 12h15m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Dz404Waves({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 22" width="54" height="18" fill="none" aria-hidden="true">
      <path d="M1 6c7-6 13-6 20 0s13 6 20 0 13-6 20 0 13 6 18 0M1 16c7-6 13-6 20 0s13 6 20 0 13-6 20 0 13 6 18 0"
        stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export default function NotFound() {
  useEffect(() => {
    const previousTitle = document.title;
    const existingRobots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const previousRobots = existingRobots?.getAttribute("content") ?? null;
    const robots = existingRobots ?? document.createElement("meta");
    document.title = "Even van koers · Dikke Zeehond";
    robots.name = "robots";
    robots.content = "noindex, follow";
    if (!existingRobots) document.head.appendChild(robots);
    return () => {
      document.title = previousTitle;
      if (!existingRobots) robots.remove();
      else if (previousRobots === null) robots.removeAttribute("content");
      else robots.setAttribute("content", previousRobots);
    };
  }, []);

  return (
    <div className="dz-404" lang="nl">
      <style>{DZ404_CSS + SEAL_GAME_CSS}</style>
      <a className="dz404-skip" href="#dz404-main">Naar de inhoud</a>

      <header className="dz404-header">
        <a className="dz404-brand" href={DZ404_LINKS.home} aria-label="Dikke Zeehond — naar de homepage">
          <img src={DZ404_LOGO} width="66" height="76" alt="Dikke Zeehond" />
          <span className="dz404-place">Strandpaviljoen<span>Paal 20 · Texel</span></span>
        </a>
        <nav className="dz404-nav" aria-label="Snel naar">
          <a href={DZ404_LINKS.menu}>Menukaart</a>
          <a href={DZ404_LINKS.webcam} className="dz404-webcam-link"><span className="dz404-live-dot" aria-hidden="true" />Strandwebcam</a>
          <ThemeToggle />
        </nav>
      </header>

      <main className="dz404-main" id="dz404-main">
        <section className="dz404-copy" aria-labelledby="dz404-title">
          <p className="dz404-eyebrow"><span />Pagina niet gevonden</p>
          <div className="dz404-number" aria-label="Foutcode 404">
            <span aria-hidden="true">4<span className="dz404-zero">0<Dz404Waves className="dz404-number-waves" /></span>4</span>
          </div>
          <h1 id="dz404-title">Even <em>van koers.</em></h1>
          <p className="dz404-description">Deze pagina is met de vloed verdwenen.<br className="dz404-desktop-break" /> Gelukkig is de weg terug zo gevonden.</p>
          <div className="dz404-actions">
            <a className="dz404-home-button" href={DZ404_LINKS.home}><Dz404Arrow direction="left" />Terug naar het paviljoen</a>
            <a className="dz404-menu-link" href={DZ404_LINKS.menu}>Bekijk de menukaart<Dz404Arrow /></a>
          </div>
          <p className="dz404-aside"><Dz404Waves />Verdwalen mag. Aanschuiven ook.</p>
        </section>

        <section className="dz404-play-section" aria-labelledby="dz404-play-title">
          <div className="dz404-play-heading">
            <div>
              <p className="dz404-eyebrow">Toch even blijven hangen?</p>
              <h2 id="dz404-play-title">Duik er even in.</h2>
            </div>
            <span className="dz404-round-label">30 sec.<span>strandpauze</span></span>
          </div>
          <p className="dz404-play-intro">Onze zeehond heeft wel zin in een visje. Help je mee?</p>
          <SealGame />
        </section>
      </main>

      <footer className="dz404-footer">
        <p>Uitwaaien. Opwarmen. Genieten.</p>
        <a href={DZ404_LINKS.contact}>Paal 20 · De Koog · Texel<Dz404Arrow /></a>
      </footer>
    </div>
  );
}

const DZ404_CSS = `
.dz-404 {
  --dz404-cream: #f6f2ea;
  --dz404-ink: #30382d;
  --dz404-olive: #343e30;
  --dz404-rust: #a74f36;
  --dz404-muted: #66665b;
  --dz404-line: #d8d1c4;
  --dz404-serif: Georgia, "Times New Roman", serif;
  min-height: 100vh;
  min-height: 100svh;
  background: var(--dz404-cream);
  color: var(--dz404-ink);
  font-family: "DM Sans", Arial, sans-serif;
  font-size: 15px;
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
  display: flex;
  flex-direction: column;
  isolation: isolate;
}
.dz-404, .dz-404 * { box-sizing: border-box; }
.dz-404 p, .dz-404 h1, .dz-404 h2 { margin: 0; }
.dz-404 a { color: inherit; text-decoration: none; }
.dz-404 button, .dz-404 a { -webkit-tap-highlight-color: transparent; }
.dz-404 button { font: inherit; }
.dz-404 a:focus-visible, .dz-404 button:focus-visible, .dz-404 [tabindex]:focus-visible {
  outline: 3px solid var(--dz404-rust); outline-offset: 5px;
}
.dz-404 ::selection { background: #e2c6af; color: var(--dz404-ink); }
.dz404-skip {
  position: fixed; top: 12px; left: 16px; z-index: 20; transform: translateY(-180%);
  background: var(--dz404-olive); color: #fff !important; padding: 12px 20px; border-radius: 4px;
}
.dz404-skip:focus { transform: none; }
.dz404-header, .dz404-main, .dz404-footer { width: min(1184px, calc(100% - 88px)); margin-inline: auto; }
.dz404-header {
  display: flex; justify-content: space-between; align-items: center;
  min-height: 122px; padding-block: 18px; border-bottom: 1px solid var(--dz404-line); gap: 24px;
}
.dz404-brand { display: inline-flex; gap: 23px; align-items: center; flex-shrink: 0; }
.dz404-brand img { display: block; width: 66px; height: 76px; }
.dz404-place { font-size: 10px; text-transform: uppercase; letter-spacing: .19em; line-height: 1.9; padding-left: 23px; border-left: 1px solid var(--dz404-line); }
.dz404-place span { display: block; color: var(--dz404-muted); }
.dz404-nav { display: flex; align-items: center; gap: 32px; font-size: 13px; font-weight: 500; }
.dz404-nav a { min-height: 44px; display: inline-flex; align-items: center; gap: 9px; transition: color .2s ease; }
.dz404-nav a:hover { color: var(--dz404-rust); }
.dz404-live-dot { width: 6px; height: 6px; border-radius: 50%; background: #7e896d; box-shadow: 0 0 0 4px rgba(126,137,109,.1); }
.dz404-main { display: grid; grid-template-columns: minmax(0, .84fr) minmax(0, 1.16fr); gap: clamp(44px, 6vw, 88px); align-items: center; flex: 1; padding-block: 54px 62px; }
.dz404-copy { padding-top: 2px; }
.dz404-eyebrow { font-size: 10px; letter-spacing: .19em; text-transform: uppercase; font-weight: 600; line-height: 1.5; color: var(--dz404-rust); }
.dz404-copy > .dz404-eyebrow { display: flex; align-items: center; gap: 12px; }
.dz404-copy > .dz404-eyebrow > span { width: 26px; height: 1px; background: currentColor; }
.dz404-number { font-family: var(--dz404-serif); font-weight: 400; font-size: clamp(142px, 15.8vw, 218px); letter-spacing: -.075em; line-height: 1; margin: 8px 0 15px -9px; color: var(--dz404-olive); user-select: none; }
.dz404-zero { display: inline-block; position: relative; }
.dz404-number-waves { position: absolute; width: 50%; height: auto; color: #9c8b68; left: 31%; top: 56%; transform: rotate(-5deg); }
.dz404-copy h1 { font-family: var(--dz404-serif); font-weight: 400; font-size: clamp(36px, 3.45vw, 47px); letter-spacing: -.055em; line-height: 1.13; }
.dz404-copy h1 em { font-weight: 400; color: #797759; }
.dz404-description { color: var(--dz404-muted); font-size: 15px; line-height: 1.85; margin-top: 19px !important; max-width: 370px; }
.dz404-actions { display: flex; align-items: flex-start; flex-direction: column; gap: 13px; margin-top: 29px; }
.dz404-home-button { min-height: 52px; border: 1px solid var(--dz404-rust); background: var(--dz404-rust); color: #fffaf3 !important; padding: 12px 21px; display: inline-flex; gap: 18px; align-items: center; justify-content: center; font-size: 13px; border-radius: 4px; font-weight: 600; transition: background .2s ease, transform .2s ease; }
.dz404-home-button:hover { background: #8d402c; transform: translateY(-2px); }
.dz404-home-button svg { width: 17px; height: 17px; flex-shrink: 0; }
.dz404-menu-link { display: inline-flex; align-items: center; gap: 14px; padding: 8px 0; min-height: 42px; font-size: 13px; text-underline-offset: 5px; }
.dz404-menu-link:hover { text-decoration: underline; }
.dz404-menu-link svg { width: 17px; height: 17px; transition: transform .2s ease; }
.dz404-menu-link:hover svg { transform: translateX(3px); }
.dz404-aside { display: flex; align-items: center; gap: 13px; font-size: 12px; color: #777564; margin-top: 35px !important; }
.dz404-aside svg { width: 32px; flex-shrink: 0; color: #9b8b68; }
.dz404-play-section { min-width: 0; }
.dz404-play-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.dz404-play-heading h2 { font-family: var(--dz404-serif); font-weight: 400; font-size: clamp(29px, 2.8vw, 37px); letter-spacing: -.045em; line-height: 1.15; margin-top: 9px; }
.dz404-round-label { width: 66px; height: 66px; border: 1px solid #c9c4b5; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-direction: column; font-family: var(--dz404-serif); font-size: 19px; line-height: 1.15; color: #77745d; flex-shrink: 0; transform: rotate(7deg); }
.dz404-round-label span { font-family: "DM Sans", Arial, sans-serif; font-size: 7px; letter-spacing: .08em; text-transform: uppercase; margin-top: 4px; }
.dz404-play-intro { margin: 13px 0 23px !important; color: var(--dz404-muted); font-size: 13px; line-height: 1.65; }
.dz404-footer { display: flex; justify-content: space-between; align-items: center; gap: 20px; min-height: 78px; padding-block: 22px; border-top: 1px solid var(--dz404-line); font-size: 11px; color: var(--dz404-muted); }
.dz404-footer p { letter-spacing: .025em; }
.dz404-footer a { display: inline-flex; align-items: center; gap: 13px; min-height: 30px; }
.dz404-footer a:hover { color: var(--dz404-rust); }
.dz404-footer svg { width: 15px; height: 15px; }
@media (min-width: 1600px) { .dz404-main { padding-block: 70px 90px; } }
@media (max-width: 1000px) {
  .dz404-header, .dz404-main, .dz404-footer { width: calc(100% - 56px); }
  .dz404-main { gap: 38px; grid-template-columns: minmax(0, .85fr) minmax(0, 1.15fr); }
  .dz404-description { font-size: 14px; }
  .dz404-copy h1 { font-size: 36px; }
  .dz404-play-intro { font-size: 12px; }
  .dz404-desktop-break { display: none; }
}
@media (max-width: 760px) {
  .dz404-header, .dz404-main, .dz404-footer { width: calc(100% - 40px); }
  .dz404-header { min-height: 99px; padding-block: 13px; }
  .dz404-brand { gap: 13px; }
  .dz404-brand img { width: 53px; height: 61px; }
  .dz404-place { font-size: 8px; padding-left: 13px; letter-spacing: .13em; }
  .dz404-nav { gap: 22px; font-size: 12px; }
  .dz404-main { grid-template-columns: 1fr; gap: 47px; padding-top: 31px; padding-bottom: 35px; max-width: 540px; }
  .dz404-copy { text-align: center; padding-top: 0; }
  .dz404-copy > .dz404-eyebrow { justify-content: center; font-size: 9px; letter-spacing: .17em; }
  .dz404-copy > .dz404-eyebrow > span { width: 20px; }
  .dz404-number { font-size: clamp(136px, 36vw, 185px); margin: 7px 0 5px -5px; }
  .dz404-copy h1 { font-size: clamp(33px, 8.5vw, 43px); }
  .dz404-description { margin: 14px auto 0 !important; max-width: 305px; line-height: 1.75; }
  .dz404-actions { align-items: center; gap: 6px; margin-top: 21px; }
  .dz404-home-button { min-height: 50px; padding: 11px 22px; }
  .dz404-aside { margin-top: 19px !important; justify-content: center; font-size: 11px; }
  .dz404-play-section { border-top: 1px solid var(--dz404-line); padding-top: 28px; }
  .dz404-play-heading h2 { font-size: 31px; }
  .dz404-play-heading .dz404-eyebrow { font-size: 8px; letter-spacing: .15em; }
  .dz404-round-label { height: 56px; width: 56px; font-size: 17px; }
  .dz404-round-label span { font-size: 6px; }
  .dz404-play-intro { font-size: 12px; margin: 12px 0 17px !important; max-width: 300px; }
  .dz404-footer { font-size: 10px; min-height: 86px; flex-direction: column; gap: 1px; padding-block: 18px; }
}
@media (max-width: 430px) {
  .dz404-place { display: none; }
  .dz404-nav { gap: 19px; }
  .dz404-webcam-link { font-size: 11px; }
}
@media (max-width: 340px) {
  .dz404-header, .dz404-main, .dz404-footer { width: calc(100% - 32px); }
  .dz404-nav { gap: 13px; font-size: 11px; }
  .dz404-copy h1 { font-size: 31px; }
  .dz404-home-button { font-size: 12px; gap: 12px; }
  .dz404-play-heading h2 { font-size: 28px; }
}
@media (prefers-reduced-motion: reduce) {
  .dz-404 *, .dz-404 *::before, .dz-404 *::after { scroll-behavior: auto !important; }
  .dz404-home-button, .dz404-menu-link svg, .dz404-nav a { transition: none; }
  .dz404-home-button:hover { transform: none; }
}
`;
