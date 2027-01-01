import { formatGrowDuration, MAX_POTS_PER_WINDOW, PHASES, PLANTS, PLANT_ORDER } from '../game/constants.js';

export function RulesModal({ open, onClose }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[86vh] overflow-y-auto rounded-3xl bg-linen border border-soil/15 shadow-2xl p-6 text-espresso"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-soil/10 pb-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-forest">
              🏠 Windowbox Wars: Rules
            </h2>
            <p className="text-sm text-espresso/70 mt-1">
              Score the most <strong>Bloom Points</strong> by growing and harvesting plants before time runs out!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-cream hover:bg-soil/10 w-9 h-9 flex items-center justify-center text-lg font-bold cursor-pointer"
            aria-label="Close rules"
          >
            ×
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm">
          <section className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/75 border border-soil/10 p-3.5">
              <h3 className="font-bold text-forest mb-1">🧰 Starting Kit</h3>
              <p className="text-espresso/80">
                3 empty pots, 1 unlimited watering can, and <strong>50 Seed Credits</strong>.
                The central Shop refreshes every 60 seconds.
              </p>
            </div>
            <div className="rounded-2xl bg-white/75 border border-soil/10 p-3.5">
              <h3 className="font-bold text-forest mb-1">🌿 Core Care Loop</h3>
              <ul className="space-y-1 text-espresso/80">
                <li><strong>Hydration:</strong> At 0%, plants wilt and stop growing.</li>
                <li><strong>Sunlight:</strong> Drag pots (or tap E/S/W/N) to follow the sun (max {MAX_POTS_PER_WINDOW} pots per window).</li>
                <li><strong>Pests:</strong> Click aphids away or use a 🐞 Ladybug Power-up.</li>
              </ul>
            </div>
          </section>

          <section>
            <h3 className="font-bold text-forest mb-2">🌱 Plant Varieties</h3>
            <div className="overflow-hidden rounded-2xl border border-soil/10 bg-white/75">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-cream text-espresso/75">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Plant</th>
                    <th className="px-3 py-2 font-semibold">Grow Time</th>
                    <th className="px-3 py-2 font-semibold">Difficulty</th>
                    <th className="px-3 py-2 font-semibold">Cost / Harvest</th>
                    <th className="px-3 py-2 font-semibold text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soil/10">
                  {PLANT_ORDER.map((id) => {
                    const p = PLANTS[id];
                    return (
                      <tr key={id}>
                        <td className="px-3 py-2 font-semibold whitespace-nowrap">
                          {p.emoji} {p.name}
                        </td>
                        <td className="px-3 py-2">{formatGrowDuration(p.growTimeSec)}</td>
                        <td className="px-3 py-2 text-espresso/75">
                          <div>{p.difficulty}</div>
                          {p.difficultyNote && (
                            <div className="text-[11px] text-espresso/60">{p.difficultyNote}</div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-espresso/75">
                          {p.seedCost}c / +{p.harvestCredits}c
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-forest">{p.points} pts</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h3 className="font-bold text-forest mb-2">⚡ Multiplayer Mechanics</h3>
            <div className="grid sm:grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-amber-sun/15 border border-amber-sun/35 p-3">
                <div className="font-bold">🐝 Pollination</div>
                <p className="text-xs text-espresso/80 mt-1">
                  If 2+ players grow the same plant at the same time, both get <strong>1.5× speed</strong>.
                </p>
              </div>
              <div className="rounded-2xl bg-sage/20 border border-forest/20 p-3">
                <div className="font-bold">🤝 Trade Market</div>
                <p className="text-xs text-espresso/80 mt-1">
                  List spare seeds for sale to rivals when the Shop runs low or is sold out.
                </p>
              </div>
              <div className="rounded-2xl bg-sky-100 border border-sky-300/70 p-3">
                <div className="font-bold">☁️ Cloudy Day</div>
                <p className="text-xs text-espresso/80 mt-1">
                  Optional sabotage card that blocks an opponent’s sun for 30 seconds.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h3 className="font-bold text-forest mb-2">⏱️ 15-Minute Timeline</h3>
            <div className="grid sm:grid-cols-2 gap-2">
              {PHASES.map((phase) => (
                <div key={phase.id} className="rounded-xl bg-white/75 border border-soil/10 px-3 py-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-espresso">{phase.label}</span>
                    <span className="text-xs font-semibold text-terracotta">{phase.timeRange}</span>
                  </div>
                  <p className="text-xs text-espresso/75 mt-0.5">{phase.description}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl bg-forest text-white font-bold px-6 py-2.5 hover:bg-forest-light transition cursor-pointer"
          >
            Got it, let’s grow!
          </button>
        </div>
      </div>
    </div>
  );
}
