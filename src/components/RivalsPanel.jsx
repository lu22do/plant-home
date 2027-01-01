import { PLANTS } from '../game/constants.js';

export function RivalsPanel({
  player,
  players,
  feed,
  elapsedSec,
  sabotageEnabled,
  pollinatedPlants,
  onCastCloudyDay,
  feedMaxHeightClass = 'max-h-56',
}) {
  const standings = Object.values(players || {}).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return b.credits - a.credits;
  });

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-espresso/55">
          Live Standings
        </h3>
        {standings.map((p, idx) => {
          const isMe = p.id === player.id;
          const growingTypes = Array.from(
            new Set(
              (p.pots || [])
                .filter((pot) => pot.plantType && pot.growth < 100 && pot.hydration > 0)
                .map((pot) => pot.plantType),
            ),
          );
          const cloudyLeft = Math.max(0, Math.ceil((p.cloudyUntil || 0) - elapsedSec));

          return (
            <div
              key={p.id}
              className={`rounded-2xl border p-2.5 space-y-1.5 ${
                isMe ? 'bg-sage/18 border-forest/30' : 'bg-linen/70 border-soil/12'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-extrabold text-espresso/50">#{idx + 1}</span>
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                    style={{ backgroundColor: p.avatarColor }}
                  />
                  <span className="text-xs font-bold truncate">
                    {p.name}
                    {isMe && ' (You)'}
                  </span>
                  {cloudyLeft > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-700 text-white">
                      ☁️ {cloudyLeft}s
                    </span>
                  )}
                </div>
                <span className="text-sm font-extrabold text-forest">{p.points} pts</span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-espresso/65">
                <div className="flex items-center gap-1 flex-wrap">
                  {growingTypes.length > 0 ? (
                    growingTypes.map((type) => (
                      <span
                        key={type}
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                          pollinatedPlants?.[type]
                            ? 'bg-amber-sun/25 text-amber-950'
                            : 'bg-white border border-soil/10'
                        }`}
                        title={pollinatedPlants?.[type] ? 'Pollination bonus active!' : 'Growing'}
                      >
                        {PLANTS[type].emoji}
                        {pollinatedPlants?.[type] ? ' 🐝' : ''}
                      </span>
                    ))
                  ) : (
                    <span className="italic opacity-65">No active plants</span>
                  )}
                </div>

                {!isMe && sabotageEnabled && (player.items?.cloudy_day || 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => onCastCloudyDay(p.id)}
                    className="rounded-lg bg-slate-700 text-white text-[10px] font-bold px-2 py-1 hover:bg-slate-600 cursor-pointer"
                  >
                    ☁️ Cloud
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-espresso/55">
          Apartment Activity Feed
        </h3>
        <div className={`space-y-1 ${feedMaxHeightClass} overflow-y-auto pr-1`}>
          {[...(feed || [])].reverse().map((ev) => (
            <div
              key={ev.id}
              className="text-[11px] text-espresso/75 bg-cream/70 rounded-xl px-2.5 py-1.5 border border-soil/8"
            >
              {ev.message}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
