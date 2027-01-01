import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLOUDY_DAY_DURATION_SEC,
  DURATION_PRESETS,
  formatGrowDuration,
  MATCH_DURATION_SEC,
  MATCH_SPEED_SCALE,
  MAX_POTS,
  PLANTS,
  STARTING_CREDITS,
  STARTING_POTS,
} from './constants.js';
import {
  buyFromShop,
  buyTradeListing,
  cancelTradeListing,
  castCloudyDay,
  computePotGrowthRate,
  createInitialPlayer,
  createInitialShop,
  createTradeListing,
  finalizeMatch,
  getActivePollinatedPlants,
  getMatchPhase,
  getSunState,
  harvestPot,
  mergeOnlineLocalPots,
  movePotToWindow,
  plantSeed,
  swatAphid,
  tickPlayerPots,
  applyFertilizer,
  applyLadybug,
  waterPot,
} from './engine.js';

describe('Windowbox Wars core rules', () => {
  it('sets up the official starting kit (3 empty pots, 50 credits)', () => {
    const p = createInitialPlayer({ id: 'p1', name: 'Ludo' });
    assert.equal(p.pots.length, STARTING_POTS);
    assert.equal(p.credits, STARTING_CREDITS);
    assert.equal(p.points, 0);
    assert.ok(p.pots.every((pot) => pot.plantType === null));
  });

  it('matches README plant tiers, grow times, and Bloom Points', () => {
    assert.equal(PLANTS.succulent.growTimeSec, 120);
    assert.equal(PLANTS.succulent.points, 10);
    assert.equal(PLANTS.sunflower.growTimeSec, 300);
    assert.equal(PLANTS.sunflower.points, 40);
    assert.equal(PLANTS.ghost_orchid.growTimeSec, 480);
    assert.equal(PLANTS.ghost_orchid.points, 120);
  });

  it('maps the 15-minute timeline phases correctly', () => {
    assert.equal(getMatchPhase(0, MATCH_DURATION_SEC).id, 'sprout');
    assert.equal(getMatchPhase(119, MATCH_DURATION_SEC).id, 'sprout');
    assert.equal(getMatchPhase(120, MATCH_DURATION_SEC).id, 'growth');
    assert.equal(getMatchPhase(720, MATCH_DURATION_SEC).id, 'bloom');
    assert.equal(getMatchPhase(840, MATCH_DURATION_SEC).id, 'harvest');
  });

  it('moves sun across East, South, West, North and unlocks Golden Hour', () => {
    const s0 = getSunState(0, MATCH_DURATION_SEC);
    assert.equal(s0.activeWindow, 'east');
    assert.equal(s0.windowLightLevels.east, 'direct');
    assert.equal(s0.windowLightLevels.south, 'partial');
    assert.equal(s0.windowLightLevels.west, 'shade');
    assert.equal(s0.isGoldenHour, false);

    const s1 = getSunState(106, MATCH_DURATION_SEC);
    assert.equal(s1.activeWindow, 'south');
    assert.equal(s1.windowLightLevels.south, 'direct');

    const golden = getSunState(840, MATCH_DURATION_SEC);
    assert.equal(golden.isGoldenHour, true);
    assert.equal(golden.windowLightLevels.east, 'direct');
    assert.equal(golden.windowLightLevels.north, 'direct');
  });

  it('wilts at 0 hydration (stops growth) and recovers when watered', () => {
    let p = createInitialPlayer({ id: 'p1', name: 'A' });
    p.seeds.sunflower = 1;
    p = plantSeed(p, 'pot-1', 'sunflower', 0).player;
    p.pots[0].hydration = 0;

    const sunState = getSunState(0, MATCH_DURATION_SEC);
    const wiltedRate = computePotGrowthRate(p.pots[0], {
      elapsedSec: 0,
      sunState,
      isCloudy: false,
      pollinatedPlants: {},
    });
    assert.equal(wiltedRate.wilted, true);
    assert.equal(wiltedRate.ratePerSec, 0);

    const watered = waterPot(p, 'pot-1').player;
    assert.equal(watered.pots[0].hydration, 100);
    const growingRate = computePotGrowthRate(watered.pots[0], {
      elapsedSec: 0,
      sunState,
      isCloudy: false,
      pollinatedPlants: {},
    });
    assert.equal(growingRate.wilted, false);
    assert.ok(growingRate.ratePerSec > 0);
  });

  it('applies 1.5x Pollination bonus when 2+ players grow the same plant', () => {
    let p1 = createInitialPlayer({ id: 'p1', name: 'A' });
    let p2 = createInitialPlayer({ id: 'p2', name: 'B' });
    p1.seeds.sunflower = 1;
    p2.seeds.sunflower = 1;
    p1 = plantSeed(p1, 'pot-1', 'sunflower', 0).player;
    p2 = plantSeed(p2, 'pot-1', 'sunflower', 0).player;

    const none = getActivePollinatedPlants({ p1 });
    assert.equal(none.sunflower, false);

    const both = getActivePollinatedPlants({ p1, p2 });
    assert.equal(both.sunflower, true);

    const sunState = getSunState(0, MATCH_DURATION_SEC);
    const soloRate = computePotGrowthRate(p1.pots[0], { elapsedSec: 0, sunState, pollinatedPlants: none }).ratePerSec;
    const pollRate = computePotGrowthRate(p1.pots[0], { elapsedSec: 0, sunState, pollinatedPlants: both }).ratePerSec;
    assert.ok(Math.abs(pollRate / soloRate - 1.5) < 0.001);
  });

  it('applies 2x growth speed during Golden Hour and 1.5x with Fertilizer', () => {
    let p = createInitialPlayer({ id: 'p1', name: 'A' });
    p.seeds.succulent = 1;
    p = plantSeed(p, 'pot-1', 'succulent', 0).player;
    p = movePotToWindow(p, 'pot-1', 'east').player;

    const normal = computePotGrowthRate(p.pots[0], {
      elapsedSec: 0,
      sunState: getSunState(0, MATCH_DURATION_SEC),
    }).ratePerSec;

    const golden = computePotGrowthRate(p.pots[0], {
      elapsedSec: 850,
      sunState: getSunState(850, MATCH_DURATION_SEC),
    }).ratePerSec;
    assert.ok(Math.abs(golden / normal - 2.0) < 0.001);

    p.items.fertilizer = 1;
    p = applyFertilizer(p, 'pot-1', 850).player;
    const boosted = computePotGrowthRate(p.pots[0], {
      elapsedSec: 850,
      sunState: getSunState(850, MATCH_DURATION_SEC),
    }).ratePerSec;
    assert.ok(Math.abs(boosted / golden - 1.5) < 0.001);
  });

  it('handles aphids, manual swatting, and Ladybug immunity', () => {
    let p = createInitialPlayer({ id: 'p1', name: 'A' });
    p.seeds.sunflower = 1;
    p = plantSeed(p, 'pot-1', 'sunflower', 10).player;
    p.pots[0].aphids = 3;

    p = swatAphid(p, 'pot-1').player;
    assert.equal(p.pots[0].aphids, 2);

    p.items.ladybug = 1;
    p = applyLadybug(p, 'pot-1', 10).player;
    assert.equal(p.pots[0].aphids, 0);
    assert.ok(p.pots[0].ladybugUntil > 10);

    // Even with rng always returning 0, Ladybug prevents aphids
    const tick = tickPlayerPots(p, {
      dtSec: 1,
      elapsedSec: 20,
      matchDurationSec: MATCH_DURATION_SEC,
      rng: () => 0,
    });
    assert.equal(tick.player.pots[0].aphids, 0);
  });

  it('supports Cloudy Day sabotage (30s sun block)', () => {
    let caster = createInitialPlayer({ id: 'c', name: 'Caster' });
    let target = createInitialPlayer({ id: 't', name: 'Target' });
    caster.items.cloudy_day = 1;
    target.seeds.sunflower = 1;
    target = plantSeed(target, 'pot-1', 'sunflower', 100).player;

    const res = castCloudyDay(caster, target, 100, true);
    assert.equal(res.ok, true);
    assert.equal(res.caster.items.cloudy_day, 0);
    assert.equal(res.target.cloudyUntil, 100 + CLOUDY_DAY_DURATION_SEC);

    const sunState = getSunState(105, MATCH_DURATION_SEC);
    const rate = computePotGrowthRate(res.target.pots[0], {
      elapsedSec: 105,
      sunState,
      isCloudy: true,
    });
    assert.equal(rate.lightLevel, 'cloudy');
    assert.equal(rate.ratePerSec, 0);
  });

  it('supports Shop buying, Trade Market create/buy/cancel, and match finalization', () => {
    const shop = createInitialShop({ elapsedSec: 0, matchDurationSec: MATCH_DURATION_SEC, sabotageEnabled: true, rng: () => 0.5 });
    let p1 = createInitialPlayer({ id: 'p1', name: 'Alice' });
    let p2 = createInitialPlayer({ id: 'p2', name: 'Bob' });

    const buyRes = buyFromShop(p1, shop, 'succulent');
    assert.equal(buyRes.ok, true);
    p1 = buyRes.player;
    assert.equal(p1.credits, STARTING_CREDITS - PLANTS.succulent.seedCost);
    assert.equal(p1.seeds.succulent, 1);

    const listRes = createTradeListing(p1, [], 'succulent', 14, 1000);
    assert.equal(listRes.ok, true);
    p1 = listRes.player;
    assert.equal(p1.seeds.succulent, 0);

    const cancelRes = cancelTradeListing(p1, listRes.tradeMarket, listRes.listing.id);
    assert.equal(cancelRes.ok, true);
    p1 = cancelRes.player;
    assert.equal(p1.seeds.succulent, 1);

    const listRes2 = createTradeListing(p1, [], 'succulent', 15, 2000);
    p1 = listRes2.player;
    const tradeBuy = buyTradeListing(p2, p1, listRes2.tradeMarket, listRes2.listing.id);
    assert.equal(tradeBuy.ok, true);
    p1 = tradeBuy.seller;
    p2 = tradeBuy.buyer;
    assert.equal(p2.seeds.succulent, 1);
    assert.equal(p1.credits, STARTING_CREDITS - PLANTS.succulent.seedCost + 15);

    // Ready plant auto-harvests at match end
    p2 = plantSeed(p2, 'pot-1', 'succulent', 0).player;
    p2.pots[0].growth = 100;
    const manualHarvestTest = harvestPot(p2, 'pot-1');
    assert.equal(manualHarvestTest.reward.points, 10);

    const finalRes = finalizeMatch({ p1, p2 });
    assert.equal(finalRes.standings[0].id, 'p2');
    assert.equal(finalRes.standings[0].points, 10);
  });

  it('buys extra terracotta pots up to MAX_POTS and preserves them during online merges', () => {
    const shop = {
      items: [{ itemId: 'extra_pot', stock: 3, maxStock: 3 }],
      lastRefreshCycle: 0,
      refreshCount: 1,
    };
    let p = createInitialPlayer({ id: 'p1', name: 'Ludo' });
    p.credits = 200;

    const first = buyFromShop(p, shop, 'extra_pot');
    assert.equal(first.ok, true);
    assert.equal(first.player.pots.length, 4);
    assert.equal(first.player.pots[3].window, 'north');
    assert.equal(first.player.credits, 155);

    const second = buyFromShop(first.player, first.shop, 'extra_pot');
    assert.equal(second.ok, true);
    assert.equal(second.player.pots.length, MAX_POTS);
    assert.equal(second.player.pots[4].window, 'east');
    assert.equal(second.player.credits, 110);

    const third = buyFromShop(second.player, second.shop, 'extra_pot');
    assert.equal(third.ok, false);

    // Local fresher growth/hydration is kept while remote newly added pot-4 is preserved
    const prevLocalPots = p.pots.map((pot, idx) =>
      idx === 0 ? { ...pot, plantType: 'succulent', growth: 42, hydration: 73 } : pot,
    );
    const mergedFromRemote = mergeOnlineLocalPots(prevLocalPots, first.player.pots);
    assert.equal(mergedFromRemote.length, 4);
    assert.equal(mergedFromRemote[0].growth, 42);
    assert.equal(mergedFromRemote[0].hydration, 73);
    assert.equal(mergedFromRemote[3].id, 'pot-4');
    assert.equal(mergedFromRemote[3].window, 'north');

    // Local newly added pot-5 is also preserved when remote snapshot lags behind
    const mergedWithLaggingRemote = mergeOnlineLocalPots(second.player.pots, first.player.pots);
    assert.equal(mergedWithLaggingRemote.length, 5);
    assert.equal(mergedWithLaggingRemote[4].id, 'pot-5');
    assert.equal(mergedWithLaggingRemote[4].window, 'east');
  });

  it('uses the same 3x simulation speed for 5-min and 15-min presets', () => {
    assert.equal(MATCH_SPEED_SCALE, 3);
    assert.equal(DURATION_PRESETS.quick.speedScale, MATCH_SPEED_SCALE);
    assert.equal(DURATION_PRESETS.standard.speedScale, MATCH_SPEED_SCALE);

    assert.equal(formatGrowDuration(PLANTS.succulent.growTimeSec), '40s');
    assert.equal(formatGrowDuration(PLANTS.sunflower.growTimeSec), '1m 40s');
    assert.equal(formatGrowDuration(PLANTS.ghost_orchid.growTimeSec), '2m 40s');

    let p = createInitialPlayer({ id: 'p1', name: 'Ludo' });
    p.seeds.sunflower = 1;
    p = plantSeed(p, 'pot-1', 'sunflower', 0).player;
    p = movePotToWindow(p, 'pot-1', 'east').player;

    const quickTick = tickPlayerPots(p, {
      dtSec: 10,
      elapsedSec: 0,
      matchDurationSec: DURATION_PRESETS.quick.seconds,
      speedScale: DURATION_PRESETS.quick.speedScale,
      rng: () => 0.99,
    });
    const standardTick = tickPlayerPots(p, {
      dtSec: 10,
      elapsedSec: 0,
      matchDurationSec: DURATION_PRESETS.standard.seconds,
      speedScale: DURATION_PRESETS.standard.speedScale,
      rng: () => 0.99,
    });

    assert.equal(quickTick.player.pots[0].growth, standardTick.player.pots[0].growth);
    assert.equal(quickTick.player.pots[0].hydration, standardTick.player.pots[0].hydration);
    assert.ok(Math.abs(quickTick.player.pots[0].growth - 10) < 0.001);
  });
});
