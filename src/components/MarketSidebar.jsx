import { useState } from 'react';
import {
  formatClock,
  formatGrowDuration,
  MAX_POTS,
  PLANTS,
  PLANT_ORDER,
  SHOP_ITEMS,
  SHOP_REFRESH_INTERVAL_SEC,
} from '../game/constants.js';
import { RivalsPanel } from './RivalsPanel.jsx';

export function MarketSidebar({
  activeTab,
  onTabChange,
  player,
  players,
  shop,
  feed,
  elapsedSec,
  sabotageEnabled,
  pollinatedPlants,
  showRivalsTab = true,
  onBuyShopItem,
  onCastCloudyDay,
}) {
  const [cloudyTargetId, setCloudyTargetId] = useState('');

  const secUntilRefresh = Math.max(
    0,
    SHOP_REFRESH_INTERVAL_SEC - (elapsedSec % SHOP_REFRESH_INTERVAL_SEC),
  );

  const standings = Object.values(players || {}).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return b.credits - a.credits;
  });

  const opponents = standings.filter((p) => p.id !== player.id);
  const effectiveTargetId =
    cloudyTargetId && opponents.some((o) => o.id === cloudyTargetId)
      ? cloudyTargetId
      : opponents[0]?.id || '';

  const totalSeeds = PLANT_ORDER.reduce((sum, type) => sum + (player.seeds?.[type] || 0), 0);

  const tabs = [
    { id: 'shop', label: 'Shop', emoji: '🏪' },
    { id: 'bag', label: 'Bag', emoji: '🎒', badge: totalSeeds + (player.items?.fertilizer || 0) + (player.items?.ladybug || 0) + (player.items?.cloudy_day || 0) },
    ...(showRivalsTab ? [{ id: 'rivals', label: 'Rivals', emoji: '🏆' }] : []),
  ];
  const effectiveTab = !showRivalsTab && activeTab === 'rivals' ? 'shop' : activeTab;

  return (
    <aside className="rounded-3xl bg-white/88 border border-soil/15 shadow-sm flex flex-col overflow-hidden lg:sticky lg:top-[116px] lg:max-h-[calc(100vh-132px)]">
      {/* Tabs */}
      <div className={`grid ${showRivalsTab ? 'grid-cols-3' : 'grid-cols-2'} gap-1 p-1.5 bg-cream border-b border-soil/10`}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={`relative rounded-xl py-2 px-1 text-[11px] font-extrabold transition flex flex-col items-center gap-0.5 cursor-pointer ${
              effectiveTab === tab.id
                ? 'bg-forest text-white shadow-xs'
                : 'text-espresso/70 hover:bg-white/70'
            }`}
          >
            <span className="text-sm leading-none">{tab.emoji}</span>
            <span>{tab.label}</span>
            {tab.badge > 0 && (
              <span
                className={`absolute top-1 right-1.5 text-[9px] min-w-[15px] h-[15px] px-1 rounded-full flex items-center justify-center font-extrabold ${
                  effectiveTab === tab.id ? 'bg-amber-sun text-espresso' : 'bg-terracotta text-white'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Scrollable tab body */}
      <div className="p-3.5 overflow-y-auto flex-1 space-y-3">
        {/* SHOP TAB */}
        {effectiveTab === 'shop' && (
          <>
            <div className="flex items-center justify-between text-xs bg-cream/80 border border-soil/10 rounded-xl px-3 py-2">
              <span className="font-bold text-espresso/75">Shared Market</span>
              <span className="font-mono font-bold text-terracotta">
                Refresh in {formatClock(secUntilRefresh)}
              </span>
            </div>

            <div className="space-y-2">
              {(shop?.items || []).map((entry) => {
                const spec = SHOP_ITEMS[entry.itemId];
                if (!spec) return null;
                const soldOut = entry.stock < 1;
                const maxPotsHit = entry.itemId === 'extra_pot' && player.pots.length >= MAX_POTS;
                const cantAfford = player.credits < spec.cost;
                const disabled = soldOut || maxPotsHit || cantAfford;

                return (
                  <div
                    key={entry.itemId}
                    className={`rounded-2xl border p-2.5 flex items-center justify-between gap-2 ${
                      soldOut ? 'bg-stone-100/80 border-stone-200 opacity-65' : 'bg-linen/65 border-soil/12'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-base">{spec.emoji}</span>
                        <span className="font-bold text-xs text-espresso truncate">{spec.name}</span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                          soldOut ? 'bg-stone-200 text-stone-600' : 'bg-forest/10 text-forest'
                        }`}>
                          {soldOut ? 'Out' : `${entry.stock} left`}
                        </span>
                      </div>
                      <p className="text-[11px] text-espresso/60 mt-0.5 leading-snug">
                        {spec.description}
                      </p>
                      {spec.kind === 'seed' && pollinatedPlants?.[spec.plantType] && (
                        <span className="inline-block mt-1 text-[10px] font-bold text-amber-800 bg-amber-sun/20 px-1.5 py-0.5 rounded-full">
                          🐝 Pollination active! (1.5×)
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onBuyShopItem(entry.itemId)}
                      className={`shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                        disabled
                          ? 'bg-stone-200 text-stone-500 cursor-not-allowed'
                          : 'bg-forest text-white hover:bg-forest-light cursor-pointer active:scale-95'
                      }`}
                    >
                      {maxPotsHit ? 'Max' : soldOut ? 'Sold' : `${spec.cost}c`}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* BAG TAB */}
        {effectiveTab === 'bag' && (
          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-espresso/55 mb-2">
                Seeds Ready to Plant
              </h3>
              <div className="space-y-1.5">
                {PLANT_ORDER.map((type) => {
                  const p = PLANTS[type];
                  const qty = player.seeds?.[type] || 0;
                  return (
                    <div
                      key={type}
                      className="rounded-xl border border-soil/10 bg-linen/70 px-3 py-2 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold">
                          {p.emoji} {p.name}
                        </div>
                        <div className="text-[10px] text-espresso/55">
                          {formatGrowDuration(p.growTimeSec)} · {p.points} pts
                        </div>
                      </div>
                      <span className={`text-sm font-extrabold ${qty > 0 ? 'text-forest' : 'text-espresso/30'}`}>
                        ×{qty}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-espresso/55 mb-2">
                Power-ups & Cards
              </h3>
              <div className="space-y-1.5">
                <div className="rounded-xl border border-soil/10 bg-linen/70 px-3 py-2 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold">🧪 Bio-Fertilizer</div>
                    <div className="text-[10px] text-espresso/55">Tap 🧪 on any growing pot</div>
                  </div>
                  <span className="text-sm font-extrabold text-forest">×{player.items?.fertilizer || 0}</span>
                </div>
                <div className="rounded-xl border border-soil/10 bg-linen/70 px-3 py-2 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold">🐞 Ladybug Power-up</div>
                    <div className="text-[10px] text-espresso/55">Tap 🐞 on any pot for 90s shield</div>
                  </div>
                  <span className="text-sm font-extrabold text-forest">×{player.items?.ladybug || 0}</span>
                </div>

                {sabotageEnabled && (
                  <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-slate-800">☁️ Cloudy Day Card</div>
                        <div className="text-[10px] text-slate-600">Block a rival’s sun for 30s</div>
                      </div>
                      <span className="text-sm font-extrabold text-slate-800">
                        ×{player.items?.cloudy_day || 0}
                      </span>
                    </div>
                    {(player.items?.cloudy_day || 0) > 0 && opponents.length > 0 && (
                      <div className="flex gap-1.5">
                        <select
                          value={effectiveTargetId}
                          onChange={(e) => setCloudyTargetId(e.target.value)}
                          className="flex-1 rounded-xl border border-sky-300 bg-white text-xs font-semibold px-2 py-1.5"
                        >
                          {opponents.map((opp) => (
                            <option key={opp.id} value={opp.id}>
                              {opp.name} ({opp.points} pts)
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => onCastCloudyDay(effectiveTargetId)}
                          className="rounded-xl bg-slate-700 text-white text-xs font-bold px-3 py-1.5 hover:bg-slate-600 cursor-pointer"
                        >
                          Cast
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* RIVALS & FEED TAB */}
        {effectiveTab === 'rivals' && (
          <RivalsPanel
            player={player}
            players={players}
            feed={feed}
            elapsedSec={elapsedSec}
            sabotageEnabled={sabotageEnabled}
            pollinatedPlants={pollinatedPlants}
            onCastCloudyDay={onCastCloudyDay}
          />
        )}
      </div>
    </aside>
  );
}
