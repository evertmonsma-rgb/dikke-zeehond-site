export default function ThemeToggle() {
  return (
    <button className="dz-theme-toggle" data-dz-theme-toggle="" type="button">
      <svg className="dz-theme-moon" aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.9 13.35A9 9 0 0 1 10.65 3.1a9 9 0 1 0 10.25 10.25Z" />
      </svg>
      <svg className="dz-theme-sun" aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
      </svg>
      <span className="dz-theme-moon dz-theme-label">Schakel avondmodus in</span>
      <span className="dz-theme-sun dz-theme-label">Schakel dagmodus in</span>
    </button>
  );
}
