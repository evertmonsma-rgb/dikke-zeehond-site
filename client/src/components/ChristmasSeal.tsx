import { useEffect, useRef } from "react";


/** A decorative, scroll-driven visitor. No timers, tracking or external assets. */
export default function ChristmasSeal({ hidden }: { hidden: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let previousY = window.scrollY;
    let direction = 1;
    const draw = () => {
      frame = 0;
      if (reduced.matches) return;
      const y = Math.max(0, window.scrollY);
      const distance = document.documentElement.scrollHeight - window.innerHeight;
      const progress = distance > 0 ? Math.min(1, y / distance) : 0;
      if (Math.abs(y - previousY) > 2) direction = y > previousY ? 1 : -1;
      previousY = y;
      const width = node.offsetWidth;
      const x = 12 + progress * Math.max(0, window.innerWidth - width - 24);
      node.style.transform = `translate3d(${x}px,0,0)`;
      node.style.setProperty("--seal-x", `${x}px`);
      node.style.setProperty("--seal-line-width", `${x + width / 2}px`);
      node.style.setProperty("--seal-facing", String(direction));
      node.style.setProperty("--seal-bob", `${-Math.abs(Math.sin(y / 65)) * 4}px`);
      node.style.setProperty("--seal-flipper", `${Math.sin(y / 65) * 12}deg`);
      node.dataset.visible = String(y > 60 && distance > 0);
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    reduced.addEventListener("change", queue);
    const observer = new ResizeObserver(queue);
    observer.observe(document.body);
    queue();
    return () => {
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      reduced.removeEventListener("change", queue);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className="dz-christmas-seal" data-hidden={hidden} aria-hidden="true">
      <style>{SEAL_STYLES}</style>
      <span className="dz-seal-scroll-line" />
      <svg viewBox="0 0 200 128" focusable="false" className="dz-seal-art">
        <ellipse cx="109" cy="115" rx="71" ry="5" fill="#30382d" opacity=".13" />
        <g className="dz-seal-facing">
          {/* A small present trailing behind our visitor. */}
          <path d="M38 104 Q52 111 65 101" fill="none" stroke="#b08b50" strokeWidth="2" />
          <rect x="12" y="81" width="28" height="28" rx="4" fill="#a74f36" stroke="#783d2d" strokeWidth="1.5" />
          <path d="M26 82v27M12 91h28" stroke="#eed4a1" strokeWidth="4" />
          <path d="M26 81C9 79 16 67 23 73L26 81C27 66 40 71 33 77Z" fill="none" stroke="#eed4a1" strokeWidth="3" strokeLinejoin="round" />
          <g className="dz-seal-body">
            {/* Rear flippers, plump body, and raised head. */}
            <path d="M71 99C51 106 45 100 44 89C53 90 59 92 65 94C50 84 49 75 55 73C64 76 72 86 77 94Z" fill="#859b9b" stroke="#425c60" strokeWidth="2" strokeLinejoin="round" />
            <path d="M64 94C65 74 91 65 116 71C126 65 123 50 131 43C142 31 164 37 168 52C170 58 180 58 181 66C184 74 172 80 162 80C160 101 137 113 108 112C85 112 67 108 64 94Z" fill="#adc1be" stroke="#425c60" strokeWidth="2.3" />
            <path d="M80 95C86 84 108 82 128 86C145 83 152 77 157 78C150 101 132 108 109 108C93 108 80 104 80 95Z" fill="#e2e8dd" />
            <path className="dz-seal-flipper" d="M124 87C113 87 101 101 104 108C111 115 131 100 138 89" fill="#8fa9a7" stroke="#425c60" strokeWidth="2" strokeLinecap="round" />
            <g fill="#789592" opacity=".6"><ellipse cx="82" cy="88" rx="3" ry="2"/><ellipse cx="94" cy="79" rx="4" ry="2.5"/><ellipse cx="108" cy="80" rx="2.5" ry="2"/></g>
            {/* Scarf in the site's warm rust red. */}
            <path d="M126 72Q143 82 160 75L158 83Q140 90 124 80Z" fill="#a74f36" stroke="#783d2d" strokeWidth="1.5" />
            <path d="M130 80L121 98L131 101L140 84" fill="#a74f36" stroke="#783d2d" strokeWidth="1.5" />
            <path d="M123 95l10 3M123 99l-1 4M127 100l-1 4M131 101l-1 4" stroke="#edd9b7" strokeWidth="2" />
            {/* Friendly face, tiny nose and whiskers. */}
            <ellipse cx="166" cy="68" rx="11" ry="7" fill="#edf0e5" />
            <ellipse cx="156" cy="56" rx="3.5" ry="4.5" fill="#273e42" />
            <circle cx="157" cy="54.5" r="1.2" fill="#fff" />
            <ellipse cx="174" cy="63" rx="4" ry="3" fill="#273e42" />
            <path d="M173 66q-1 7-7 6M165 66l-13-3M164 69l-14 2M178 68l11-2M178 71l9 3" fill="none" stroke="#425c60" strokeWidth="1.4" strokeLinecap="round" />
            <ellipse cx="148" cy="65" rx="5" ry="3" fill="#c5846d" opacity=".55" />
            {/* Soft folded Christmas hat. */}
            <path d="M128 43C127 27 134 14 150 13C165 12 175 22 174 32C168 27 161 24 158 29L160 41Z" fill="#a74f36" stroke="#783d2d" strokeWidth="2" />
            <path d="M135 31q2-12 12-14" fill="none" stroke="#d58b6d" strokeWidth="3" strokeLinecap="round" />
            <path d="M128 39Q143 33 160 38Q166 40 164 46Q148 42 130 48Q123 48 124 43Z" fill="#fff6e5" stroke="#d8cbb5" strokeWidth="1.5" />
            <circle cx="174" cy="33" r="7" fill="#fff6e5" stroke="#d8cbb5" strokeWidth="1.5" />
          </g>
        </g>
      </svg>
    </div>
  );
}

const SEAL_STYLES = `
.dz-christmas-seal{position:fixed;left:0;bottom:8px;width:154px;height:auto;z-index:45;pointer-events:none;user-select:none;opacity:0;visibility:hidden;contain:layout style;--seal-facing:1;--seal-bob:0px;--seal-flipper:0deg}
.dz-christmas-seal[data-visible="true"]:not([data-hidden="true"]){opacity:1;visibility:visible}
.dz-seal-scroll-line{position:absolute;left:calc(-1 * var(--seal-x, 0px));bottom:-8px;width:var(--seal-line-width, 0px);height:3px;background:#e8bc45;border-radius:0 3px 3px 0;pointer-events:none}
.dz-seal-art{display:block;width:100%;height:auto;overflow:visible;filter:drop-shadow(0 2px 2px #fff8)}
.dz-seal-facing{transform:scaleX(var(--seal-facing));transform-origin:100px 64px}
.dz-seal-body{transform:translateY(var(--seal-bob))}
.dz-seal-flipper{transform:rotate(var(--seal-flipper));transform-origin:134px 90px}
@media(max-width:620px){.dz-christmas-seal{width:112px;bottom:calc(78px + env(safe-area-inset-bottom))}}
@media(prefers-reduced-motion:reduce){.dz-christmas-seal{display:none!important}}
@media print{.dz-christmas-seal{display:none!important}}
`;
