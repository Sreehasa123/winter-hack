const STATIONS = [
  { id: 'hero', label: 'Arrival' },
  { id: 'tradition', label: 'Tradition' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'smart-draw', label: 'Smart draw' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'features', label: 'Features' },
  { id: 'final-cta', label: 'Start' },
] as const;

export function ScrollProgress({ scrollProgress }: { scrollProgress: number }) {
  const clamped = Math.max(0, Math.min(1, scrollProgress));

  return (
    <aside
      aria-label="Story scroll progress"
      className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-3 md:flex"
    >
      <div className="relative flex flex-col items-center gap-4 rounded-full border border-white/15 bg-[#0B1B3A]/70 px-2 py-3 backdrop-blur">
        {/* Moving tiny sleigh */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-5 text-sm transition-transform duration-150"
          style={{ top: `${10 + clamped * 82}%` }}
        >
          🛷
        </div>

        {STATIONS.map((st, idx) => {
          const stationPos = idx / (STATIONS.length - 1);
          const active = Math.abs(clamped - stationPos) < 0.1;
          return (
            <a
              key={st.id}
              href={`#${st.id}`}
              aria-label={`Jump to ${st.label}`}
              title={st.label}
              className={`h-2.5 w-2.5 rounded-full transition-all ${
                active
                  ? 'scale-125 bg-[#F5C542] shadow-[0_0_10px_#F5C542]'
                  : 'bg-white/30 hover:bg-white/70'
              }`}
            />
          );
        })}
      </div>
    </aside>
  );
}
