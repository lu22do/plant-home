import { useState } from 'react';
import {
  formatClock,
  formatGrowDuration,
  MAX_POTS,
  MAX_TRADE_PRICE,
  MIN_TRADE_PRICE,
  PLANTS,
  PLANT_ORDER,
  SHOP_ITEMS,
  SHOP_REFRESH_INTERVAL_SEC,
} from '../game/constants.js';

export function MarketSidebar({
  activeTab,
  onTabChange,
  player,
  players,
  shop,
  tradeMarket,
  feed,
  elapsedSec,
  sabotageEnabled,
  pollinatedPlants,
  onBuyShopItem,
  onCreateListing,
  onBuyListing,
  onCancelListing,
  onCastCloudyDay,
}) {
  const [listPlantType, setListPlantType] = useState('succulent');
  const [listPrice, setListPrice] = useState(14);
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
  const activeTradeCount = (tradeMarket || []).length;

  const tabs = [
    { id: 'shop', label: 'Shop', emoji: '🏪' },
    { id: 'satchel', label: 'Satchel', emoji: '🎒', badge: totalSeeds + (player.items?.fertilizer || 0) + (player.items?.ladybug || 0) + (player.items?.cloudy_day || 0) },
    { id: 'trade', label: 'Trade', emoji: '🤝', badge: activeTradeCount || undefined },
    { id: 'rivals', label: 'Rivals', emoji: '🏆' },
  ];

  const handlePostListing = (e) => {
    e.preventDefault();
    onCreateListing(listPlantType, Number(listPrice));
  };

  return (
    <aside className="rounded-3xl bg-white/88 border border-soil/15 shadow-sm flex flex-col overflow-hidden lg:sticky lg:top-[116px] lg:max-h-[calc(100vh-132px)]">
      {/* Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1.5 bg-cream border-b border-soil/10">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={`relative rounded-xl py-2 px-1 text-[11px] font-extrabold transition flex flex-col items-center gap-0.5 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-forest text-white shadow-xs'
                : 'text-espresso/70 hover:bg-white/70'
            }`}
          >
            <span className="text-sm leading-none">{tab.emoji}</span>
            <span>{tab.label}</span>
            {tab.badge > 0 && (
              <span
                className={`absolute top-1 right-1.5 text-[9px] min-w-[15px] h-[15px] px-1 rounded-full flex items-center justify-center font-extrabold ${
                  activeTab === tab.id ? 'bg-amber-sun text-espresso' : 'bg-terracotta text-white'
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
        {activeTab === 'shop' && (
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

        {/* SATCHEL TAB */}
        {activeTab === 'satchel' && (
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

        {/* TRADE MARKET TAB */}
        {activeTab === 'trade' && (
          <div className="space-y-3">
            <form
              onSubmit={handlePostListing}
              className="rounded-2xl bg-cream/85 border border-soil/12 p-3 space-y-2"
            >
              <div className="text-xs font-extrabold text-forest">Sell a Seed to Rivals</div>
              <div className="flex gap-1.5">
                <select
                  value={listPlantType}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setListPlantType(nextType);
                    setListPrice(PLANTS[nextType].seedCost + 4);
                  }}
                  className="flex-1 rounded-xl border border-soil/15 bg-white text-xs font-semibold px-2 py-1.5"
                >
                  {PLANT_ORDER.map((type) => (
                    <option key={type} value={type}>
                      {PLANTS[type].emoji} {PLANTS[type].name} (own {player.seeds?.[type] || 0})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={MIN_TRADE_PRICE}
                  max={MAX_TRADE_PRICE}
                  value={listPrice}
                  onChange={(e) => setListPrice(e.target.value)}
                  className="w-16 rounded-xl border border-soil/15 bg-white text-xs font-bold px-2 py-1.5 text-center"
                  aria-label="Sale price in credits"
                />
              </div>
              <button
                type="submit"
                disabled={(player.seeds?.[listPlantType] || 0) < 1}
                className={`w-full rounded-xl py-1.5 text-xs font-extrabold transition ${
                  (player.seeds?.[listPlantType] || 0) < 1
                    ? 'bg-stone-200 text-stone-500 cursor-not-allowed'
                    : 'bg-forest text-white hover:bg-forest-light cursor-pointer'
                }`}
              >
                Post Listing ({listPrice}c)
              </button>
            </form>

            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-espresso/55">
                Active Player Listings
              </h3>
              {(tradeMarket || []).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-soil/20 p-4 text-center text-xs text-espresso/55">
                  No player listings yet. Post a spare seed when the Shop runs low!
                </div>
              ) : (
                tradeMarket.map((listing) => {
                  const spec = PLANTS[listing.plantType];
                  const isMine = listing.sellerId === player.id;
                  const cantAfford = player.credits < listing.price;
                  return (
                    <div
                      key={listing.id}
                      className="rounded-2xl border border-soil/12 bg-linen/70 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {spec.emoji} {spec.name}
                        </div>
                        <div className="text-[11px] text-espresso/60">
                          Seller: {isMine ? 'You' : listing.sellerName}
                        </div>
                      </div>
                      {isMine ? (
                        <button
                          type="button"
                          onClick={() => onCancelListing(listing.id)}
                          className="rounded-xl bg-cream border border-soil/15 text-xs font-bold px-2.5 py-1.5 hover:bg-terracotta/15 cursor-pointer"
                        >
                          Cancel
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={cantAfford}
                          onClick={() => onBuyListing(listing.id)}
                          className={`rounded-xl text-xs font-extrabold px-3 py-1.5 ${
                            cantAfford
                              ? 'bg-stone-200 text-stone-500 cursor-not-allowed'
                              : 'bg-forest text-white hover:bg-forest-light cursor-pointer'
                          }`}
                        >
                          Buy {listing.price}c
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* RIVALS & FEED TAB */}
        {activeTab === 'rivals' && (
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
              <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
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
        )}
      </div>
    </aside>
  );
}
