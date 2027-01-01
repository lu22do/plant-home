import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLOUDY_DAY_DURATION_SEC,
  DURATION_PRESETS,
  formatGrowDuration,
  MATCH_DURATION_SEC,
  MATCH_SPEED_SCALE,
  MAX_POTS,
  MAX_POTS_PER_WINDOW,
  OVERWATER_DURATION_SEC,
  OVERWATER_GROWTH_PENALTY,
  PLANT_ORDER,
  PLANTS,
  STARTING_CREDITS,
  STARTING_POTS,
} from './constants.js';
import { runBotTurn } from './bots.js';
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
  getWindowPots,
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
    assert.equal(PLANTS.sunflower.growTimeSec, 240);
    assert.equal(PLANTS.sunflower.points, 32);
    assert.equal(PLANTS.sunflower.harvestCredits, 40);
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
    assert.equal(formatGrowDuration(PLANTS.sunflower.growTimeSec), '1m 20s');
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
    assert.ok(Math.abs(quickTick.player.pots[0].growth - 12.5) < 0.001);
  });

  it('supports Zanzibar Gem stats, half-light preference, and overwatering penalty', () => {
    assert.ok(PLANT_ORDER.includes('zanzibar_gem'));
    assert.equal(PLANTS.zanzibar_gem.points, 80);
    assert.equal(formatGrowDuration(PLANTS.zanzibar_gem.growTimeSec), '2m');

    let p = createInitialPlayer({ id: 'p1', name: 'Ludo' });
    assert.equal(p.seeds.zanzibar_gem, 0);
    assert.equal(p.harvested.zanzibar_gem, 0);

    let p2 = createInitialPlayer({ id: 'p2', name: 'Fern' });
    p.seeds.zanzibar_gem = 1;
    p2.seeds.zanzibar_gem = 1;
    p = plantSeed(p, 'pot-1', 'zanzibar_gem', 0).player;
    p2 = plantSeed(p2, 'pot-1', 'zanzibar_gem', 0).player;

    const pollinated = getActivePollinatedPlants({ p, p2 });
    assert.equal(pollinated.zanzibar_gem, true);

    // At elapsedSec 0: east = direct, south = partial, west = shade
    const sunState = getSunState(0, MATCH_DURATION_SEC);
    const directPot = { ...p.pots[0], window: 'east' };
    const partialPot = { ...p.pots[0], window: 'south' };
    const shadePot = { ...p.pots[0], window: 'west' };

    const directRate = computePotGrowthRate(directPot, { elapsedSec: 0, sunState }).ratePerSec;
    const partialRate = computePotGrowthRate(partialPot, { elapsedSec: 0, sunState }).ratePerSec;
    const shadeRate = computePotGrowthRate(shadePot, { elapsedSec: 0, sunState }).ratePerSec;

    assert.ok(partialRate > directRate);
    assert.ok(partialRate > shadeRate);

    // Watering while hydration > 0 triggers overwatering penalty
    p = movePotToWindow(p, 'pot-1', 'south').player;
    p.pots[0].hydration = 50;
    const overwaterRes = waterPot(p, 'pot-1', 10);
    assert.equal(overwaterRes.ok, true);
    assert.equal(overwaterRes.overwatered, true);
    assert.equal(overwaterRes.player.pots[0].overwateredUntil, 10 + OVERWATER_DURATION_SEC);
    assert.equal(overwaterRes.player.pots[0].hydration, 100);

    const penalizedRate = computePotGrowthRate(overwaterRes.player.pots[0], {
      elapsedSec: 15,
      sunState,
    });
    assert.equal(penalizedRate.multipliers.overwatered, true);
    assert.ok(Math.abs(penalizedRate.ratePerSec / partialRate - OVERWATER_GROWTH_PENALTY) < 0.001);

    const recoveredRate = computePotGrowthRate(overwaterRes.player.pots[0], {
      elapsedSec: 10 + OVERWATER_DURATION_SEC,
      sunState,
    });
    assert.equal(recoveredRate.multipliers.overwatered, false);
    assert.ok(Math.abs(recoveredRate.ratePerSec - partialRate) < 0.001);

    // Watering when fully dry (0%) does not trigger overwatering
    let dryPlayer = {
      ...overwaterRes.player,
      pots: overwaterRes.player.pots.map((pot, idx) =>
        idx === 0 ? { ...pot, hydration: 0, overwateredUntil: 0 } : pot,
      ),
    };
    const safeWaterRes = waterPot(dryPlayer, 'pot-1', 40);
    assert.equal(safeWaterRes.ok, true);
    assert.equal(safeWaterRes.overwatered, false);
    assert.equal(safeWaterRes.player.pots[0].overwateredUntil, 0);
    assert.equal(safeWaterRes.player.pots[0].hydration, 100);

    // Bot moves Zanzibar Gem to partial light and only waters at 0%
    let bot = createInitialPlayer({ id: 'bot-1', name: 'Moss', isBot: true });
    bot.seeds.zanzibar_gem = 1;
    bot = plantSeed(bot, 'pot-1', 'zanzibar_gem', 0).player;
    bot = movePotToWindow(bot, 'pot-1', 'east').player;
    bot.pots[0].hydration = 20;

    const botTurnDryWait = runBotTurn(
      'bot-1',
      {
        elapsedSec: 0,
        matchDurationSec: MATCH_DURATION_SEC,
        speedScale: MATCH_SPEED_SCALE,
        players: { 'bot-1': bot },
        shop: createInitialShop({ elapsedSec: 0, matchDurationSec: MATCH_DURATION_SEC, rng: () => 0.5 }),
        tradeMarket: [],
        sabotageEnabled: false,
      },
      () => 0.99,
    );
    assert.equal(botTurnDryWait.changed, true);
    const updatedBotPot = botTurnDryWait.bot.pots[0];
    assert.ok(updatedBotPot.window === 'south' || updatedBotPot.window === 'north');
    assert.equal(updatedBotPot.hydration, 20);
    assert.equal(updatedBotPot.overwateredUntil, 0);

    const dryBot = {
      ...botTurnDryWait.bot,
      pots: botTurnDryWait.bot.pots.map((pot, idx) => (idx === 0 ? { ...pot, hydration: 0 } : pot)),
    };
    const botTurnWater = runBotTurn(
      'bot-1',
      {
        elapsedSec: 0,
        matchDurationSec: MATCH_DURATION_SEC,
        speedScale: MATCH_SPEED_SCALE,
        players: { 'bot-1': dryBot },
        shop: createInitialShop({ elapsedSec: 0, matchDurationSec: MATCH_DURATION_SEC, rng: () => 0.5 }),
        tradeMarket: [],
        sabotageEnabled: false,
      },
      () => 0.99,
    );
    assert.equal(botTurnWater.changed, true);
    assert.equal(botTurnWater.bot.pots[0].hydration, 100);
    assert.equal(botTurnWater.bot.pots[0].overwateredUntil, 0);
  });

  it('limits each window to MAX_POTS_PER_WINDOW pots for players, extra pots, and bots', () => {
    assert.equal(MAX_POTS_PER_WINDOW, 2);

    let p = createInitialPlayer({ id: 'p1', name: 'Ludo' });
    // Starting windows: pot-1 east, pot-2 south, pot-3 west
    const moveSecondIn = movePotToWindow(p, 'pot-2', 'east');
    assert.equal(moveSecondIn.ok, true);
    p = moveSecondIn.player;

    // No-op move within the same full window is still allowed
    const noopMove = movePotToWindow(p, 'pot-1', 'east');
    assert.equal(noopMove.ok, true);

    // 3rd pot into east is rejected
    const moveThirdIn = movePotToWindow(p, 'pot-3', 'east');
    assert.equal(moveThirdIn.ok, false);
    assert.match(moveThirdIn.error, /full|2/i);

    // Moving one pot out makes room again
    const moveOut = movePotToWindow(p, 'pot-1', 'south');
    assert.equal(moveOut.ok, true);
    const moveThirdAfter = movePotToWindow(moveOut.player, 'pot-3', 'east');
    assert.equal(moveThirdAfter.ok, true);
    assert.equal(moveThirdAfter.player.pots.filter((pot) => pot.window === 'east').length, 2);

    // Buying an extra pot avoids a full preferred window ('north' when length === 3)
    const shop = {
      items: [{ itemId: 'extra_pot', stock: 2, maxStock: 2 }],
      lastRefreshCycle: 0,
      refreshCount: 1,
    };
    let buyer = createInitialPlayer({ id: 'p2', name: 'Buyer' });
    buyer.credits = 200;
    buyer.pots[0].window = 'north';
    buyer.pots[1].window = 'north';
    buyer.pots[2].window = 'west';
    const buyRes = buyFromShop(buyer, shop, 'extra_pot');
    assert.equal(buyRes.ok, true);
    assert.equal(buyRes.player.pots[3].window, 'east');
    assert.equal(buyRes.player.pots.filter((pot) => pot.window === 'north').length, 2);

    // Bot respects 2 pots per window and prioritizes higher-value plants in direct sun
    let bot = createInitialPlayer({ id: 'bot-1', name: 'Fern', isBot: true });
    bot.seeds.succulent = 1;
    bot.seeds.sunflower = 1;
    bot.seeds.ghost_orchid = 1;
    bot = plantSeed(bot, 'pot-1', 'succulent', 0).player;
    bot = plantSeed(bot, 'pot-2', 'sunflower', 0).player;
    bot = plantSeed(bot, 'pot-3', 'ghost_orchid', 0).player;
    bot.pots[0].window = 'west'; // shade
    bot.pots[1].window = 'south'; // partial
    bot.pots[2].window = 'west'; // shade

    const botTurn = runBotTurn(
      'bot-1',
      {
        elapsedSec: 0,
        matchDurationSec: MATCH_DURATION_SEC,
        speedScale: MATCH_SPEED_SCALE,
        players: { 'bot-1': bot },
        shop: createInitialShop({ elapsedSec: 0, matchDurationSec: MATCH_DURATION_SEC, rng: () => 0.5 }),
        tradeMarket: [],
        sabotageEnabled: false,
      },
      () => 0.99,
    );
    assert.equal(botTurn.changed, true);
    const eastPots = botTurn.bot.pots.filter((pot) => pot.window === 'east');
    assert.equal(eastPots.length, 2);
    const eastTypes = eastPots.map((pot) => pot.plantType).sort();
    assert.deepEqual(eastTypes, ['ghost_orchid', 'sunflower']);
    const succulentPot = botTurn.bot.pots.find((pot) => pot.plantType === 'succulent');
    assert.ok(succulentPot.window === 'south' || succulentPot.window === 'north');
  });

  it('appends moved/bought pots to the right and compacts left on removal', () => {
    let p = createInitialPlayer({ id: 'p1', name: 'Ludo' });
    // Starting windows: pot-1 east (slot 0), pot-2 south (slot 0), pot-3 west (slot 0)
    // Add pot-1 into south (which already has pot-2): pot-2 stays left, pot-1 goes right
    p = movePotToWindow(p, 'pot-1', 'south').player;
    assert.deepEqual(
      getWindowPots(p.pots, 'south').map((pot) => pot.id),
      ['pot-2', 'pot-1'],
    );
    assert.equal(p.pots.find((pot) => pot.id === 'pot-2').windowSlot, 0);
    assert.equal(p.pots.find((pot) => pot.id === 'pot-1').windowSlot, 1);

    // Remove the left pot (pot-2) from south -> pot-1 shifts to slot 0 (left)
    p = movePotToWindow(p, 'pot-2', 'east').player;
    assert.deepEqual(
      getWindowPots(p.pots, 'south').map((pot) => pot.id),
      ['pot-1'],
    );
    assert.equal(p.pots.find((pot) => pot.id === 'pot-1').windowSlot, 0);

    // Add pot-3 into south -> goes to the right (slot 1)
    p = movePotToWindow(p, 'pot-3', 'south').player;
    assert.deepEqual(
      getWindowPots(p.pots, 'south').map((pot) => pot.id),
      ['pot-1', 'pot-3'],
    );
    assert.equal(p.pots.find((pot) => pot.id === 'pot-3').windowSlot, 1);

    // Harvesting the right pot preserves its slot
    p.seeds.succulent = 1;
    p = plantSeed(p, 'pot-3', 'succulent', 0).player;
    p.pots.find((pot) => pot.id === 'pot-3').growth = 100;
    p = harvestPot(p, 'pot-3').player;
    assert.deepEqual(
      getWindowPots(p.pots, 'south').map((pot) => pot.id),
      ['pot-1', 'pot-3'],
    );
    assert.equal(p.pots.find((pot) => pot.id === 'pot-3').windowSlot, 1);

    // Buying an extra pot into an occupied window adds it to the right (slot 1)
    const shop = {
      items: [{ itemId: 'extra_pot', stock: 1, maxStock: 1 }],
      lastRefreshCycle: 0,
      refreshCount: 1,
    };
    let buyer = createInitialPlayer({ id: 'p2', name: 'Buyer' });
    buyer.credits = 200;
    // Place pot-3 in 'north' (the modulo default when pots.length === 3)
    buyer = movePotToWindow(buyer, 'pot-3', 'north').player;
    const buyRes = buyFromShop(buyer, shop, 'extra_pot');
    assert.equal(buyRes.ok, true);
    assert.deepEqual(
      getWindowPots(buyRes.player.pots, 'north').map((pot) => pot.id),
      ['pot-3', 'pot-4'],
    );
    assert.equal(buyRes.player.pots.find((pot) => pot.id === 'pot-3').windowSlot, 0);
    assert.equal(buyRes.player.pots.find((pot) => pot.id === 'pot-4').windowSlot, 1);
  });
});
