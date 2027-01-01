import { useState } from 'react';
import { MAX_POTS_PER_WINDOW, WINDOW_META } from '../game/constants.js';
import { getWindowPots } from '../game/engine.js';
import { PotCard } from './PotCard.jsx';

const DISPLAY_ORDER = ['north', 'east', 'west', 'south'];

export function WindowboxGrid({
  player,
  elapsedSec,
  sunState,
  isCloudy,
  pollinatedPlants,
  onMovePot,
  onPlantSeed,
  onWaterPot,
  onSwatAphid,
  onUseLadybug,
  onUseFertilizer,
  onHarvestPot,
  onQuickBuySeed,
}) {
  const [draggedPotId, setDraggedPotId] = useState(null);
  const [hoverWindow, setHoverWindow] = useState(null);

  const handleDropOnWindow = (e, targetWindow) => {
    e.preventDefault();
    const potId = e.dataTransfer.getData('text/plain') || draggedPotId;
    setHoverWindow(null);
    setDraggedPotId(null);
    if (potId) {
      onMovePot(potId, targetWindow);
    }
  };

  const windowCounts = player.pots.reduce(
    (acc, p) => {
      acc[p.window] = (acc[p.window] || 0) + 1;
      return acc;
    },
    { east: 0, south: 0, west: 0, north: 0 },
  );
  const draggedPot = draggedPotId ? player.pots.find((p) => p.id === draggedPotId) : null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      {DISPLAY_ORDER.map((winId) => {
        const meta = WINDOW_META[winId];
        const rawLight = sunState.windowLightLevels[winId];
        const effectiveLight = isCloudy ? 'cloudy' : rawLight;
        const potsHere = getWindowPots(player.pots, winId);
        const isHovered = hoverWindow === winId;
        const isFull = potsHere.length >= MAX_POTS_PER_WINDOW;
        const canDropHere = !isFull || draggedPot?.window === winId;

        const boxTheme =
          effectiveLight === 'cloudy'
            ? 'bg-gradient-to-br from-slate-200/90 via-slate-100/90 to-slate-200/75 border-slate-400/50'
            : effectiveLight === 'direct'
              ? 'bg-gradient-to-br from-amber-100/95 via-yellow-50/90 to-orange-50/85 border-amber-sun/70 shadow-[0_10px_28px_-14px_rgba(244,185,66,0.65)]'
              : effectiveLight === 'partial'
                ? 'bg-gradient-to-br from-orange-50/70 via-linen to-cream/70 border-amber-sun/30'
                : 'bg-gradient-to-br from-stone-200/65 via-linen/80 to-stone-100/70 border-soil/15';

        const lightLabel =
          effectiveLight === 'cloudy'
            ? { icon: '☁️', text: 'Clouded (No Sun)', cls: 'bg-slate-700 text-white' }
            : effectiveLight === 'direct'
              ? { icon: '☀️', text: sunState.isGoldenHour ? 'Golden Hour' : 'Direct Sun', cls: 'bg-amber-sun text-espresso' }
              : effectiveLight === 'partial'
                ? { icon: '⛅', text: 'Partial Light', cls: 'bg-orange-100 text-orange-900' }
                : { icon: '🌒', text: 'Shade', cls: 'bg-stone-200 text-stone-700' };

        return (
          <section
            key={winId}
            onDragOver={(e) => {
              e.preventDefault();
              if (hoverWindow !== winId) setHoverWindow(winId);
            }}
            onDragLeave={() => {
              if (hoverWindow === winId) setHoverWindow(null);
            }}
            onDrop={(e) => handleDropOnWindow(e, winId)}
            className={`rounded-3xl border-2 p-2.5 sm:p-3 min-h-[368px] xl:h-[368px] flex flex-col transition-all ${boxTheme} ${
              isHovered
                ? canDropHere
                  ? 'ring-4 ring-forest/35 scale-[1.01]'
                  : 'ring-4 ring-terracotta/45'
                : ''
            }`}
          >
            {/* Window header sill */}
            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-soil/10">
              <div>
                <h2 className="font-extrabold text-sm text-espresso flex items-center gap-1.5">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-white/80 border border-soil/15 text-[11px] font-extrabold text-forest">
                    {meta.short}
                  </span>
                  {meta.label}
                </h2>
                <p className="text-[11px] font-medium text-espresso/55">{meta.compass}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                    isFull
                      ? 'bg-terracotta/15 text-terracotta-dark border-terracotta/30'
                      : 'bg-white/75 text-espresso/60 border-soil/15'
                  }`}
                  title={`Up to ${MAX_POTS_PER_WINDOW} pots per window`}
                >
                  {potsHere.length}/{MAX_POTS_PER_WINDOW}
                </span>
                <span className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1 ${lightLabel.cls}`}>
                  <span>{lightLabel.icon}</span>
                  <span>{lightLabel.text}</span>
                </span>
              </div>
            </div>

            {/* Pots inside this window */}
            {potsHere.length > 0 ? (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 flex-1 min-h-0">
                {potsHere.map((pot) => (
                  <PotCard
                    key={pot.id}
                    pot={pot}
                    player={player}
                    elapsedSec={elapsedSec}
                    sunState={sunState}
                    isCloudy={isCloudy}
                    pollinatedPlants={pollinatedPlants}
                    windowCounts={windowCounts}
                    onDragStart={setDraggedPotId}
                    onMovePot={onMovePot}
                    onPlantSeed={onPlantSeed}
                    onWaterPot={onWaterPot}
                    onSwatAphid={onSwatAphid}
                    onUseLadybug={onUseLadybug}
                    onUseFertilizer={onUseFertilizer}
                    onHarvestPot={onHarvestPot}
                    onQuickBuySeed={onQuickBuySeed}
                  />
                ))}
              </div>
            ) : (
              <div className="flex-1 rounded-2xl border-2 border-dashed border-soil/18 bg-white/35 flex flex-col items-center justify-center text-center p-4">
                <span className="text-2xl opacity-50 mb-1">
                  {effectiveLight === 'direct' ? '☀️' : '🪟'}
                </span>
                <p className="text-xs font-bold text-espresso/55">
                  {isHovered
                    ? `Drop pot on ${meta.label}`
                    : effectiveLight === 'direct'
                      ? 'Prime sunlight! Drag a pot here'
                      : 'Drag a pot here or tap ' + meta.short}
                </p>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
