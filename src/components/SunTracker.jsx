import { formatClock, PHASES, WINDOW_META } from '../game/constants.js';

export function SunTracker({
  elapsedSec,
  matchDurationSec,
  phase,
  sunState,
  cloudyRemainingSec,
  cloudyBy,
  credits,
  points,
  muted,
  onToggleMute,
  onOpenRules,
  onLeaveMatch,
  roomCode,
}) {
  const remainingSec = Math.max(0, matchDurationSec - elapsedSec);
  const progressPct = Math.min(100, Math.max(0, (elapsedSec / matchDurationSec) * 100));

  return (
    <header className="sticky top-0 z-30 bg-linen/92 backdrop-blur-md border-b border-soil/12">
      <div className="max-w-[1680px] mx-auto px-3 sm:px-5 py-2.5 space-y-2">
        {/* Top row: Brand + Clock + Sun + Stats + Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <span className="text-xl sm:text-2xl">🪴</span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-base sm:text-lg leading-none text-forest">
                  Windowbox Wars
                </h1>
                {roomCode && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-forest/10 text-forest border border-forest/20">
                    Room {roomCode}
                  </span>
                )}
              </div>
              <div className="text-[11px] font-semibold text-espresso/60 mt-0.5">
                {phase.label}
                {sunState.isGoldenHour && (
                  <span className="ml-1.5 text-amber-700 font-bold">· ✨ 2× Golden Hour!</span>
                )}
              </div>
            </div>
          </div>

          {/* Center HUD: Timer + Sun Compass */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className={`px-3 py-1.5 rounded-2xl border font-mono text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-1.5 ${
                sunState.isGoldenHour
                  ? 'bg-amber-sun/25 border-amber-sun text-amber-900 animate-sun-pulse'
                  : remainingSec <= 120
                    ? 'bg-terracotta/15 border-terracotta/40 text-terracotta-dark'
                    : 'bg-white border-soil/15 text-espresso'
              }`}
            >
              <span className="text-sm">⏱</span>
              {formatClock(remainingSec)}
            </div>

            <div className="px-3 py-1.5 rounded-2xl border border-amber-sun/50 bg-amber-sun/15 text-xs sm:text-sm font-bold text-amber-950 flex items-center gap-2">
              <span className="text-base">{sunState.isGoldenHour ? '✨' : '☀️'}</span>
              {sunState.isGoldenHour ? (
                <span>All Windows Direct!</span>
              ) : (
                <span>
                  {WINDOW_META[sunState.activeWindow].label}
                  <span className="hidden md:inline font-medium text-amber-900/70">
                    {' '}→ {WINDOW_META[sunState.nextWindow].short} in {formatClock(sunState.secUntilShift)}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Right HUD: Score, Credits, Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="px-2.5 sm:px-3 py-1.5 rounded-2xl bg-forest text-white text-xs sm:text-sm font-extrabold flex items-center gap-1 shadow-xs">
              <span>🌸</span>
              <span>{points}</span>
              <span className="hidden sm:inline font-semibold opacity-80">pts</span>
            </div>
            <div className="px-2.5 sm:px-3 py-1.5 rounded-2xl bg-amber-sun/25 border border-amber-sun/50 text-espresso text-xs sm:text-sm font-extrabold flex items-center gap-1">
              <span>💰</span>
              <span>{credits}c</span>
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white border border-soil/15 hover:bg-cream flex items-center justify-center text-sm cursor-pointer"
              title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              aria-label="Toggle sound"
            >
              {muted ? '🔇' : '🔊'}
            </button>
            <button
              type="button"
              onClick={onOpenRules}
              className="px-2.5 h-8 sm:h-9 rounded-xl bg-white border border-soil/15 hover:bg-cream text-xs font-bold cursor-pointer"
            >
              Rules
            </button>
            <button
              type="button"
              onClick={onLeaveMatch}
              className="px-2.5 h-8 sm:h-9 rounded-xl bg-cream border border-soil/15 hover:bg-terracotta/15 hover:text-terracotta-dark text-xs font-bold cursor-pointer"
              title="Leave match"
            >
              Exit
            </button>
          </div>
        </div>

        {/* Timeline bar across 4 official phases */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 h-2.5 rounded-full bg-soil/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                sunState.isGoldenHour
                  ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500'
                  : 'bg-gradient-to-r from-sage via-forest-light to-amber-sun'
              }`}
              style={{ width: `${progressPct}%` }}
            />
            {PHASES.slice(1).map((p) => (
              <span
                key={p.id}
                className="absolute top-0 bottom-0 w-0.5 bg-white/80"
                style={{ left: `${p.startRatio * 100}%` }}
              />
            ))}
          </div>
          <div className="hidden md:flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-espresso/50">
            {PHASES.map((p) => (
              <span
                key={p.id}
                className={p.id === phase.id ? 'text-forest font-extrabold' : ''}
              >
                {p.label.replace('The ', '')}
              </span>
            ))}
          </div>
        </div>

        {/* Cloudy Day alert banner */}
        {cloudyRemainingSec > 0 && (
          <div className="rounded-2xl bg-slate-700 text-white px-3.5 py-2 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-lg animate-cloud-drift inline-block">☁️</span>
              <span>
                Cloudy Day! {cloudyBy ? `${cloudyBy} blocked your sun.` : 'Your windows are clouded over.'}
              </span>
            </div>
            <span className="font-mono bg-white/20 px-2 py-0.5 rounded-lg">
              {Math.ceil(cloudyRemainingSec)}s
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
