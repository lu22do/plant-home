import {
  MATCH_DURATION_SEC,
  MATCH_SPEED_SCALE,
  MAX_POTS_PER_WINDOW,
  PLANTS,
  PLANT_ORDER,
  WINDOWS,
} from './constants.js';
import {
  buyFromShop,
  buyTradeListing,
  castCloudyDay,
  createTradeListing,
  getSunState,
  harvestPot,
  movePotToWindow,
  plantSeed,
  swatAphid,
  applyFertilizer,
  applyLadybug,
  waterPot,
} from './engine.js';

function getBestWindowForPlant(plantType, sunState, currentWindow, pots) {
  if (sunState.isGoldenHour || sunState.activeWindow === 'all') {
    return currentWindow;
  }
  const spec = PLANTS[plantType];
  if (!spec) return sunState.activeWindow;

  const candidates = pots
    ? WINDOWS.filter(
        (win) =>
          win === currentWindow ||
          pots.filter((p) => p.window === win).length < MAX_POTS_PER_WINDOW,
      )
    : WINDOWS;

  if (candidates.length === 0) return currentWindow;

  let bestWindow = candidates.includes(currentWindow) ? currentWindow : candidates[0];
  let bestFactor = spec.sunFactor[sunState.windowLightLevels[bestWindow]] ?? 0;

  for (const win of candidates) {
    const factor = spec.sunFactor[sunState.windowLightLevels[win]] ?? 0;
    if (factor > bestFactor) {
      bestFactor = factor;
      bestWindow = win;
    }
  }
  return bestWindow;
}

function freeWindowSlotIfBlockedByEmptyPot(bot, targetWindow) {
  const potsInTarget = bot.pots.filter((p) => p.window === targetWindow);
  if (potsInTarget.length < MAX_POTS_PER_WINDOW) return { bot, changed: false };
  const emptyPot = potsInTarget.find((p) => !p.plantType);
  if (!emptyPot) return { bot, changed: false };
  const fallbackWindow = WINDOWS.find(
    (win) =>
      win !== targetWindow &&
      bot.pots.filter((p) => p.window === win).length < MAX_POTS_PER_WINDOW,
  );
  if (!fallbackWindow) return { bot, changed: false };
  const res = movePotToWindow(bot, emptyPot.id, fallbackWindow);
  return res.ok ? { bot: res.player, changed: true } : { bot, changed: false };
}

function chooseBestSeedToBuy(remainingSimSec, credits) {
  // Prefer high-tier seeds only if enough time remains to finish them (with small buffer)
  if (remainingSimSec >= 330 && credits >= PLANTS.ghost_orchid.seedCost) {
    return 'ghost_orchid';
  }
  if (remainingSimSec >= 240 && credits >= PLANTS.zanzibar_gem.seedCost) {
    return 'zanzibar_gem';
  }
  if (remainingSimSec >= 145 && credits >= PLANTS.sunflower.seedCost) {
    return 'sunflower';
  }
  if (remainingSimSec >= 55 && credits >= PLANTS.succulent.seedCost) {
    return 'succulent';
  }
  return null;
}

/**
 * Executes up to a few sensible actions for a single AI rival.
 * Returns mutated clones inside a patch descriptor so both local state and Firestore can apply them.
 */
export function runBotTurn(botId, state, rng = Math.random) {
  const originalBot = state.players?.[botId];
  if (!originalBot) return { changed: false };

  let bot = {
    ...originalBot,
    seeds: { ...originalBot.seeds },
    items: { ...originalBot.items },
    harvested: { ...originalBot.harvested },
    pots: originalBot.pots.map((p) => ({ ...p })),
  };
  let shop = state.shop;
  let tradeMarket = [...(state.tradeMarket || [])];
  const updatedOthers = {};
  const events = [];
  let changed = false;

  const elapsedSec = state.elapsedSec || 0;
  const matchDurationSec = state.matchDurationSec || MATCH_DURATION_SEC;
  const speedScale = state.speedScale ?? MATCH_SPEED_SCALE;
  const remainingSimSec = Math.max(0, (matchDurationSec - elapsedSec) * speedScale);
  const sunState = getSunState(elapsedSec, matchDurationSec);

  // 1. Harvest any ready plants immediately
  for (const pot of bot.pots) {
    if (pot.plantType && pot.growth >= 100) {
      const res = harvestPot(bot, pot.id);
      if (res.ok) {
        bot = res.player;
        changed = true;
        events.push({
          type: 'harvest',
          message: `${bot.name} harvested a ${res.reward.plantName} (+${res.reward.points} pts)!`,
        });
      }
    }
  }

  // 2. Water thirsty plants & fend off aphids
  for (const pot of bot.pots) {
    if (!pot.plantType) continue;
    const spec = PLANTS[pot.plantType];
    const shouldWater = spec.waterOnlyWhenDry
      ? pot.hydration <= 0
      : pot.hydration < Math.max(35, (spec.optimalHydrationMin || 0) + 12);
    if (shouldWater) {
      const res = waterPot(bot, pot.id, elapsedSec);
      if (res.ok) {
        bot = res.player;
        changed = true;
      }
    }

    if (pot.aphids > 0) {
      if ((bot.items.ladybug || 0) > 0) {
        const res = applyLadybug(bot, pot.id, elapsedSec);
        if (res.ok) {
          bot = res.player;
          changed = true;
          events.push({
            type: 'ladybug',
            message: `${bot.name} released a Ladybug on their ${spec.name}!`,
          });
        }
      } else {
        const res = swatAphid(bot, pot.id);
        if (res.ok) {
          bot = res.player;
          changed = true;
        }
      }
    }
  }

  // 3. Move growing pots into their optimal window (higher-value plants claim slots first; skip during Golden Hour)
  if (!sunState.isGoldenHour && sunState.activeWindow !== 'all') {
    const orderedPotIds = bot.pots
      .filter((p) => p.plantType)
      .sort((a, b) => PLANTS[b.plantType].points - PLANTS[a.plantType].points)
      .map((p) => p.id);

    for (const potId of orderedPotIds) {
      let pot = bot.pots.find((p) => p.id === potId);
      if (!pot || !pot.plantType) continue;
      const idealWindow = getBestWindowForPlant(pot.plantType, sunState, pot.window);
      if (idealWindow !== pot.window) {
        const freed = freeWindowSlotIfBlockedByEmptyPot(bot, idealWindow);
        if (freed.changed) {
          bot = freed.bot;
          changed = true;
          pot = bot.pots.find((p) => p.id === potId);
        }
      }
      const targetWindow = getBestWindowForPlant(pot.plantType, sunState, pot.window, bot.pots);
      if (pot.window !== targetWindow) {
        const res = movePotToWindow(bot, pot.id, targetWindow);
        if (res.ok) {
          bot = res.player;
          changed = true;
        }
      }
    }
  }

  // 4. Plant any seeds in inventory into empty pots (highest tier first)
  const emptyPots = bot.pots.filter((p) => !p.plantType);
  for (const pot of emptyPots) {
    const ownedSeed = [...PLANT_ORDER].reverse().find((type) => (bot.seeds[type] || 0) > 0);
    if (!ownedSeed) break;
    const res = plantSeed(bot, pot.id, ownedSeed, elapsedSec);
    if (res.ok) {
      bot = res.player;
      changed = true;
      const idealWindow = getBestWindowForPlant(ownedSeed, sunState, pot.window);
      if (idealWindow !== pot.window) {
        const freed = freeWindowSlotIfBlockedByEmptyPot(bot, idealWindow);
        if (freed.changed) bot = freed.bot;
      }
      const targetWindow = getBestWindowForPlant(ownedSeed, sunState, pot.window, bot.pots);
      if (pot.window !== targetWindow) {
        const moveRes = movePotToWindow(bot, pot.id, targetWindow);
        if (moveRes.ok) bot = moveRes.player;
      }
    }
  }

  // 5. Use owned fertilizer on highest-value active growing plant
  if ((bot.items.fertilizer || 0) > 0) {
    const candidate = bot.pots
      .filter((p) => p.plantType && p.growth < 85 && (p.fertilizerUntil || 0) <= elapsedSec)
      .sort((a, b) => PLANTS[b.plantType].points - PLANTS[a.plantType].points)[0];
    if (candidate) {
      const res = applyFertilizer(bot, candidate.id, elapsedSec);
      if (res.ok) {
        bot = res.player;
        changed = true;
      }
    }
  }

  // 6. Buy from shop if empty pot exists or occasionally stock up on boosters
  const remainingEmpty = bot.pots.filter((p) => !p.plantType).length;
  const totalSeedsOwned = PLANT_ORDER.reduce((s, t) => s + (bot.seeds[t] || 0), 0);
  if (remainingEmpty > totalSeedsOwned) {
    const desired = chooseBestSeedToBuy(remainingSimSec, bot.credits);
    if (desired) {
      const buyRes = buyFromShop(bot, shop, desired);
      if (buyRes.ok) {
        bot = buyRes.player;
        shop = buyRes.shop;
        changed = true;
        // Immediately plant in the first empty pot
        const targetPot = bot.pots.find((p) => !p.plantType);
        if (targetPot) {
          const pRes = plantSeed(bot, targetPot.id, desired, elapsedSec);
          if (pRes.ok) {
            bot = pRes.player;
            const idealWindow = getBestWindowForPlant(desired, sunState, targetPot.window);
            if (idealWindow !== targetPot.window) {
              const freed = freeWindowSlotIfBlockedByEmptyPot(bot, idealWindow);
              if (freed.changed) bot = freed.bot;
            }
            const targetWindow = getBestWindowForPlant(desired, sunState, targetPot.window, bot.pots);
            if (targetPot.window !== targetWindow) {
              const mRes = movePotToWindow(bot, targetPot.id, targetWindow);
              if (mRes.ok) bot = mRes.player;
            }
          }
        }
      } else {
        // Fallback: check Trade Market for that seed if priced reasonably
        const listing = tradeMarket.find(
          (l) =>
            l.sellerId !== bot.id &&
            l.plantType === desired &&
            l.price <= Math.round(PLANTS[desired].seedCost * 1.25) &&
            bot.credits >= l.price,
        );
        if (listing && state.players[listing.sellerId]) {
          const seller = updatedOthers[listing.sellerId] || state.players[listing.sellerId];
          const tRes = buyTradeListing(bot, seller, tradeMarket, listing.id);
          if (tRes.ok) {
            bot = tRes.buyer;
            updatedOthers[listing.sellerId] = tRes.seller;
            tradeMarket = tRes.tradeMarket;
            changed = true;
            events.push({
              type: 'trade',
              message: `${bot.name} bought a ${PLANTS[listing.plantType].name} seed from ${seller.name}!`,
            });
          }
        } else if (desired !== 'succulent') {
          // Try Succulent as fallback
          const fallbackRes = buyFromShop(bot, shop, 'succulent');
          if (fallbackRes.ok) {
            bot = fallbackRes.player;
            shop = fallbackRes.shop;
            changed = true;
          }
        }
      }
    }
  } else if (rng() < 0.25) {
    // Consider upgrading pot, buying fertilizer, or sabotage
    const shouldSabotage =
      state.sabotageEnabled &&
      remainingSimSec > 90 &&
      bot.credits >= 30 &&
      (bot.items.cloudy_day || 0) === 0 &&
      rng() < 0.35;

    if (shouldSabotage) {
      const sRes = buyFromShop(bot, shop, 'cloudy_day');
      if (sRes.ok) {
        bot = sRes.player;
        shop = sRes.shop;
        changed = true;
      }
    } else if (bot.pots.length < 4 && bot.credits >= 55 && remainingSimSec > 240) {
      const potRes = buyFromShop(bot, shop, 'extra_pot');
      if (potRes.ok) {
        bot = potRes.player;
        shop = potRes.shop;
        changed = true;
        events.push({
          type: 'shop',
          message: `${bot.name} bought an extra Terracotta Pot!`,
        });
      }
    } else if (bot.credits >= 28 && (bot.items.fertilizer || 0) === 0 && remainingSimSec > 100) {
      const fRes = buyFromShop(bot, shop, 'fertilizer');
      if (fRes.ok) {
        bot = fRes.player;
        shop = fRes.shop;
        changed = true;
      }
    }
  }

  // 7. Cast owned Cloudy Day on the leading opponent if sabotage is enabled
  if (state.sabotageEnabled && (bot.items.cloudy_day || 0) > 0 && rng() < 0.55) {
    const opponents = Object.values(state.players).filter(
      (p) => p.id !== bot.id && (p.cloudyUntil || 0) <= elapsedSec,
    );
    opponents.sort((a, b) => b.points - a.points);
    const target = opponents[0];
    if (target) {
      const cRes = castCloudyDay(bot, updatedOthers[target.id] || target, elapsedSec, true);
      if (cRes.ok) {
        bot = cRes.caster;
        updatedOthers[target.id] = cRes.target;
        changed = true;
        events.push({
          type: 'cloudy',
          message: `${bot.name} dropped a Cloudy Day on ${target.name} (30s)!`,
        });
      }
    }
  }

  // 8. Occasionally list a spare Succulent seed on the Trade Market
  if (
    rng() < 0.08 &&
    (bot.seeds.succulent || 0) > 1 &&
    tradeMarket.filter((l) => l.sellerId === bot.id).length === 0
  ) {
    const price = PLANTS.succulent.seedCost + 2;
    const listRes = createTradeListing(bot, tradeMarket, 'succulent', price, Date.now());
    if (listRes.ok) {
      bot = listRes.player;
      tradeMarket = listRes.tradeMarket;
      changed = true;
      events.push({
        type: 'trade',
        message: `${bot.name} listed a Succulent seed for ${price}c.`,
      });
    }
  }

  if (!changed) return { changed: false };
  return {
    changed: true,
    bot,
    shop,
    tradeMarket,
    updatedOthers,
    events,
  };
}
