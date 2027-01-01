import { MAX_POTS_PER_WINDOW, PLANTS, PLANT_ORDER, WINDOWS, WINDOW_META } from '../game/constants.js';
import { computePotGrowthRate } from '../game/engine.js';
import { PlantArt } from './PlantArt.jsx';

const LIGHT_BADGE = {
  direct: { label: '☀️ Direct', cls: 'bg-amber-sun/25 text-amber-950 border-amber-sun/55' },
  partial: { label: '⛅ Partial', cls: 'bg-orange-50 text-orange-800 border-orange-200' },
  shade: { label: '🌒 Shade', cls: 'bg-slate-100 text-slate-600 border-slate-300' },
  cloudy: { label: '☁️ Clouded', cls: 'bg-slate-700 text-white border-slate-600' },
};

export function PotCard({
  pot,
  player,
  elapsedSec,
  sunState,
  isCloudy,
  pollinatedPlants,
  windowCounts = {},
  onDragStart,
  onMovePot,
  onPlantSeed,
  onWaterPot,
  onSwatAphid,
  onUseLadybug,
  onUseFertilizer,
  onHarvestPot,
  onQuickBuySeed,
}) {
  const rateInfo = computePotGrowthRate(pot, {
    elapsedSec,
    sunState,
    isCloudy,
    pollinatedPlants,
  });

  const spec = pot.plantType ? PLANTS[pot.plantType] : null;
  const lightBadge = LIGHT_BADGE[rateInfo.lightLevel] || LIGHT_BADGE.shade;
  const ladybugRemaining = Math.max(0, Math.ceil((pot.ladybugUntil || 0) - elapsedSec));
  const fertRemaining = Math.max(0, Math.ceil((pot.fertilizerUntil || 0) - elapsedSec));
  const overwaterRemaining = Math.max(0, Math.ceil((pot.overwateredUntil || 0) - elapsedSec));
  const preferredLight = spec?.preferredLight || 'direct';
  const isReady = Boolean(pot.plantType && pot.growth >= 100);
  const needsWater = Boolean(
    pot.plantType &&
      !isReady &&
      (spec?.waterOnlyWhenDry ? pot.hydration <= 0 : pot.hydration < 35),
  );
  const ownedSeeds = PLANT_ORDER.filter((type) => (player.seeds?.[type] || 0) > 0);

  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', pot.id);
        e.dataTransfer.effectAllowed = 'move';
        if (onDragStart) onDragStart(pot.id);
      }}
      className={`group relative rounded-2xl border p-2 flex flex-col gap-1.5 h-full transition-all cursor-grab active:cursor-grabbing ${
        isReady
          ? 'bg-gradient-to-b from-amber-50 to-white border-amber-sun shadow-md'
          : rateInfo.wilted
            ? 'bg-stone-100/95 border-terracotta/60 shadow-sm'
            : overwaterRemaining > 0
              ? 'bg-sky-50/90 border-sky-500/70 shadow-sm'
              : pot.aphids > 0
                ? 'bg-lime-50/90 border-lime-500/70 shadow-sm'
                : 'bg-white/92 border-soil/15 hover:border-forest/35 shadow-xs'
      }`}
    >
      {/* Card Header: Plant title + quick window buttons */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="min-w-0 flex items-center gap-1.5">
          <span className="text-xs font-extrabold text-espresso truncate">
            {spec ? `${spec.emoji} ${spec.name}` : '🪴 Empty Pot'}
          </span>
          {spec && (
            <span className="text-[10px] font-bold text-forest bg-forest/10 px-1.5 py-0.5 rounded-full shrink-0">
              {spec.points}p
            </span>
          )}
        </div>
        <div className="flex items-center gap-0.5 shrink-0" title="Move pot to window">
          {WINDOWS.map((win) => {
            const isWinFull =
              pot.window !== win && (windowCounts[win] || 0) >= MAX_POTS_PER_WINDOW;
            return (
              <button
                key={win}
                type="button"
                disabled={isWinFull}
                onClick={(e) => {
                  e.stopPropagation();
                  onMovePot(pot.id, win);
                }}
                className={`w-5 h-5 rounded-md text-[10px] font-extrabold transition ${
                  pot.window === win
                    ? 'bg-forest text-white cursor-pointer'
                    : isWinFull
                      ? 'bg-cream/60 text-espresso/30 cursor-not-allowed'
                      : sunState.windowLightLevels[win] === preferredLight && !isCloudy
                        ? 'bg-amber-sun/35 text-amber-950 hover:bg-amber-sun/60 cursor-pointer'
                        : 'bg-cream text-espresso/60 hover:bg-soil/15 cursor-pointer'
                }`}
                title={
                  isWinFull
                    ? `${WINDOW_META[win].label} (Full — max ${MAX_POTS_PER_WINDOW} pots)`
                    : `Move to ${WINDOW_META[win].label}`
                }
              >
                {WINDOW_META[win].short}
              </button>
            );
          })}
        </div>
      </div>

      {/* Center art */}
      <div className="flex-1 flex flex-col items-center justify-center">
        <PlantArt
          plantType={pot.plantType}
          growth={pot.growth}
          wilted={rateInfo.wilted}
          aphids={pot.aphids}
          hasLadybug={ladybugRemaining > 0}
          hasFertilizer={fertRemaining > 0}
          size={72}
          onSwatAphid={() => onSwatAphid(pot.id)}
        />

        {/* Status & Multiplier Pills */}
        {pot.plantType && (
          <div className="flex flex-wrap items-center justify-center gap-1 mt-1">
            <span className={`text-[10px] leading-none font-bold px-1.5 py-0.5 rounded-full border ${lightBadge.cls}`}>
              {lightBadge.label}
            </span>
            {rateInfo.multipliers.pollination && !isReady && (
              <span className="text-[10px] leading-none font-bold px-1.5 py-0.5 rounded-full bg-amber-sun/20 text-amber-900 border border-amber-sun/40">
                🐝 1.5×
              </span>
            )}
            {rateInfo.multipliers.goldenHour && !isReady && (
              <span className="text-[10px] leading-none font-bold px-1.5 py-0.5 rounded-full bg-yellow-200/80 text-yellow-950 border border-yellow-400">
                ✨ 2×
              </span>
            )}
            {fertRemaining > 0 && !isReady && (
              <span className="text-[10px] leading-none font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                🧪 {fertRemaining}s
              </span>
            )}
            {ladybugRemaining > 0 && (
              <span className="text-[10px] leading-none font-bold px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300">
                🐞 {ladybugRemaining}s
              </span>
            )}
            {rateInfo.wilted && (
              <span className="text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-full bg-terracotta text-white">
                {spec?.waterOnlyWhenDry ? 'DRY — WATER!' : 'WILTED!'}
              </span>
            )}
            {overwaterRemaining > 0 && !isReady && (
              <span className="text-[10px] leading-none font-extrabold px-1.5 py-0.5 rounded-full bg-sky-700 text-white">
                💧 Overwatered {overwaterRemaining}s
              </span>
            )}
            {spec?.preferredLight === 'partial' && rateInfo.lightLevel === 'direct' && !isReady && (
              <span className="text-[10px] leading-none font-bold px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800 border border-orange-300">
                ☀️ Too Bright
              </span>
            )}
            {rateInfo.multipliers.lowHydrationPenalty && !rateInfo.wilted && !isReady && (
              <span className="text-[10px] leading-none font-bold px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800 border border-orange-300">
                Low Water!
              </span>
            )}
          </div>
        )}
      </div>

      {/* Empty Pot: Plant Seed Controls */}
      {!pot.plantType && (
        <div className="space-y-1.5">
          {ownedSeeds.length > 0 ? (
            <div className="grid gap-1">
              {ownedSeeds.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => onPlantSeed(pot.id, type)}
                  className="w-full rounded-xl bg-forest text-white text-[11px] font-bold py-1 px-2 hover:bg-forest-light transition flex items-center justify-between gap-1 cursor-pointer"
                >
                  <span className="truncate">Plant {PLANTS[type].emoji} {PLANTS[type].name}</span>
                  <span className="opacity-80 shrink-0">×{player.seeds[type]}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="text-center space-y-1">
              <p className="text-[11px] text-espresso/55 font-medium">
                No seeds in satchel
              </p>
              <button
                type="button"
                onClick={onQuickBuySeed}
                className="w-full rounded-xl bg-cream border border-soil/15 text-xs font-bold py-1 hover:bg-amber-sun/25 transition cursor-pointer"
              >
                Buy Seeds →
              </button>
            </div>
          )}
        </div>
      )}

      {/* Active Plant Bars & Actions */}
      {pot.plantType && (
        <div className="space-y-1">
          {/* Growth bar */}
          <div>
            <div className="flex justify-between text-[10px] leading-tight font-bold text-espresso/65 mb-0.5">
              <span>Growth</span>
              <span>{Math.round(pot.growth)}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-soil/12 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  isReady
                    ? 'bg-gradient-to-r from-amber-sun to-emerald-500'
                    : rateInfo.wilted
                      ? 'bg-stone-400'
                      : 'bg-forest-light'
                }`}
                style={{ width: `${Math.min(100, pot.growth)}%` }}
              />
            </div>
          </div>

          {/* Hydration bar */}
          <div>
            <div className="flex justify-between text-[10px] leading-tight font-bold text-espresso/65 mb-0.5">
              <span>Hydration</span>
              <span className={needsWater ? 'text-terracotta font-extrabold' : ''}>
                {Math.round(pot.hydration)}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-soil/12 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  pot.hydration <= 0
                    ? 'bg-terracotta'
                    : !spec?.waterOnlyWhenDry && pot.hydration < 35
                      ? 'bg-orange-400'
                      : 'bg-sky-500'
                }`}
                style={{ width: `${Math.min(100, pot.hydration)}%` }}
              />
            </div>
          </div>

          {/* Action Buttons */}
          {isReady ? (
            <button
              type="button"
              onClick={() => onHarvestPot(pot.id)}
              className="w-full rounded-xl bg-gradient-to-r from-amber-sun to-amber-500 text-espresso font-extrabold text-xs py-1.5 shadow-sm hover:brightness-105 active:scale-[0.98] transition cursor-pointer"
            >
              🌸 Harvest (+{spec.points} pts · +{spec.harvestCredits}c)
            </button>
          ) : (
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => onWaterPot(pot.id)}
                title={
                  spec?.waterOnlyWhenDry && pot.hydration > 0
                    ? 'Wait until 0% hydration before watering Zanzibar Gem'
                    : undefined
                }
                className={`flex-1 min-w-[70px] rounded-xl text-xs font-bold py-1 px-2 transition cursor-pointer ${
                  needsWater || rateInfo.wilted
                    ? 'bg-sky-600 text-white hover:bg-sky-500 animate-pulse'
                    : 'bg-sky-100 text-sky-900 hover:bg-sky-200'
                }`}
              >
                💧 Water
              </button>

              {pot.aphids > 0 && (
                <button
                  type="button"
                  onClick={() => onSwatAphid(pot.id)}
                  className="rounded-xl bg-lime-700 text-white text-xs font-bold py-1 px-2 hover:bg-lime-600 cursor-pointer"
                  title="Swat one aphid"
                >
                  🐛 ×{pot.aphids}
                </button>
              )}

              {(player.items?.ladybug || 0) > 0 && (pot.aphids > 0 || ladybugRemaining === 0) && (
                <button
                  type="button"
                  onClick={() => onUseLadybug(pot.id)}
                  className="rounded-xl bg-rose-100 text-rose-900 border border-rose-200 text-xs font-bold py-1 px-2 hover:bg-rose-200 cursor-pointer"
                  title="Release Ladybug: clears aphids + 90s immunity"
                >
                  🐞
                </button>
              )}

              {(player.items?.fertilizer || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => onUseFertilizer(pot.id)}
                  className="rounded-xl bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold py-1 px-2 hover:bg-emerald-200 cursor-pointer"
                  title="Apply Bio-Fertilizer: 1.5× speed for 90s"
                >
                  🧪
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
