import {
  APHID_GROWTH_PENALTY,
  APHID_OUTBREAK_COUNT,
  CLOUDY_DAY_DURATION_SEC,
  FERTILIZER_DURATION_SEC,
  FERTILIZER_MULTIPLIER,
  GOLDEN_HOUR_MULTIPLIER,
  LADYBUG_IMMUNITY_SEC,
  MATCH_DURATION_SEC,
  MAX_POTS,
  MAX_POTS_PER_WINDOW,
  MAX_TRADE_PRICE,
  MIN_TRADE_PRICE,
  OVERWATER_DURATION_SEC,
  OVERWATER_GROWTH_PENALTY,
  PHASES,
  PLANTS,
  PLANT_ORDER,
  POLLINATION_MULTIPLIER,
  SHOP_ITEMS,
  SHOP_REFRESH_INTERVAL_SEC,
  STARTING_CREDITS,
  STARTING_POTS,
  WINDOW_META,
  WINDOWS,
} from './constants.js';

function clonePlayer(player) {
  return {
    ...player,
    seeds: { ...player.seeds },
    items: { ...player.items },
    harvested: { ...player.harvested },
    pots: player.pots.map((pot) => ({ ...pot })),
  };
}

function makeEmptyPot(id, windowId, windowSlot = 0) {
  return {
    id,
    window: windowId,
    windowSlot,
    plantType: null,
    growth: 0,
    hydration: 100,
    aphids: 0,
    fertilizerUntil: 0,
    ladybugUntil: 0,
    overwateredUntil: 0,
    plantedAtSec: null,
  };
}

export function getWindowPots(pots = [], windowId) {
  return pots
    .filter((pot) => pot.window === windowId)
    .sort((a, b) => (a.windowSlot ?? 0) - (b.windowSlot ?? 0));
}

export function getMatchPhase(elapsedSec, matchDurationSec = MATCH_DURATION_SEC) {
  const duration = Math.max(1, matchDurationSec);
  const ratio = Math.min(1, Math.max(0, elapsedSec / duration));
  for (let i = PHASES.length - 1; i >= 0; i -= 1) {
    if (ratio >= PHASES[i].startRatio) {
      return {
        ...PHASES[i],
        index: i,
        ratio,
      };
    }
  }
  return { ...PHASES[0], index: 0, ratio };
}

export function getSunState(elapsedSec, matchDurationSec = MATCH_DURATION_SEC) {
  const duration = Math.max(1, matchDurationSec);
  const clamped = Math.min(duration, Math.max(0, elapsedSec));
  const goldenStart = duration * (14 / 15);
  const isGoldenHour = clamped >= goldenStart;

  if (isGoldenHour) {
    return {
      activeWindow: 'all',
      nextWindow: 'all',
      progressInWindow: Math.min(1, (clamped - goldenStart) / Math.max(1, duration - goldenStart)),
      secUntilShift: Math.max(0, duration - clamped),
      windowLightLevels: {
        east: 'direct',
        south: 'direct',
        west: 'direct',
        north: 'direct',
      },
      isGoldenHour: true,
    };
  }

  // 2 full rotations across East -> South -> West -> North (8 segments) before Golden Hour
  const totalSegments = WINDOWS.length * 2;
  const segmentLength = goldenStart / totalSegments;
  const rawIndex = Math.floor(clamped / segmentLength);
  const segmentIdx = Math.min(totalSegments - 1, rawIndex);
  const activeIdx = segmentIdx % WINDOWS.length;
  const nextIdx = (activeIdx + 1) % WINDOWS.length;
  const progressInWindow = (clamped - segmentIdx * segmentLength) / segmentLength;
  const secUntilShift = (segmentIdx + 1) * segmentLength - clamped;

  const windowLightLevels = {};
  WINDOWS.forEach((win, idx) => {
    const diff = Math.abs(idx - activeIdx);
    const circularDist = Math.min(diff, WINDOWS.length - diff);
    if (circularDist === 0) {
      windowLightLevels[win] = 'direct';
    } else if (circularDist === 1) {
      windowLightLevels[win] = 'partial';
    } else {
      windowLightLevels[win] = 'shade';
    }
  });

  return {
    activeWindow: WINDOWS[activeIdx],
    nextWindow: WINDOWS[nextIdx],
    progressInWindow,
    secUntilShift,
    windowLightLevels,
    isGoldenHour: false,
  };
}

export function getActivePollinatedPlants(players) {
  const counts = Object.fromEntries(PLANT_ORDER.map((type) => [type, 0]));

  Object.values(players || {}).forEach((player) => {
    if (!player || !Array.isArray(player.pots)) return;
    const activeTypes = new Set();
    player.pots.forEach((pot) => {
      if (pot.plantType && pot.growth < 100 && pot.hydration > 0) {
        activeTypes.add(pot.plantType);
      }
    });
    activeTypes.forEach((type) => {
      if (type in counts) counts[type] += 1;
    });
  });

  return {
    ...Object.fromEntries(PLANT_ORDER.map((type) => [type, counts[type] >= 2])),
    counts,
  };
}

function randomInt(min, max, rng) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function generateShopStock(
  elapsedSec,
  matchDurationSec = MATCH_DURATION_SEC,
  sabotageEnabled = true,
  rng = Math.random,
) {
  const phase = getMatchPhase(elapsedSec, matchDurationSec);
  const stock = [];

  const pushItem = (itemId, qty) => {
    stock.push({ itemId, stock: qty, maxStock: qty });
  };

  if (phase.id === 'sprout') {
    pushItem('succulent', randomInt(4, 6, rng));
    pushItem('sunflower', randomInt(2, 4, rng));
    pushItem('zanzibar_gem', randomInt(1, 3, rng));
    if (rng() < 0.75) pushItem('ghost_orchid', randomInt(1, 2, rng));
    pushItem('fertilizer', randomInt(2, 3, rng));
    pushItem('ladybug', randomInt(2, 3, rng));
    pushItem('extra_pot', 2);
  } else if (phase.id === 'growth') {
    pushItem('succulent', randomInt(2, 5, rng));
    pushItem('sunflower', randomInt(2, 4, rng));
    pushItem('zanzibar_gem', randomInt(1, 3, rng));
    pushItem('ghost_orchid', randomInt(1, 3, rng));
    pushItem('fertilizer', randomInt(2, 4, rng));
    pushItem('ladybug', randomInt(2, 3, rng));
    pushItem('extra_pot', 2);
  } else if (phase.id === 'bloom') {
    pushItem('succulent', randomInt(3, 5, rng));
    pushItem('sunflower', randomInt(2, 4, rng));
    pushItem('zanzibar_gem', randomInt(1, 2, rng));
    pushItem('ghost_orchid', randomInt(1, 2, rng));
    pushItem('fertilizer', randomInt(2, 4, rng));
    pushItem('ladybug', randomInt(2, 3, rng));
    if (rng() < 0.5) pushItem('extra_pot', 1);
  } else {
    // Golden Hour: push fast crops & boosters
    pushItem('succulent', randomInt(4, 6, rng));
    pushItem('sunflower', randomInt(2, 4, rng));
    pushItem('zanzibar_gem', randomInt(1, 2, rng));
    pushItem('fertilizer', randomInt(3, 5, rng));
    pushItem('ladybug', 2);
  }

  if (sabotageEnabled) {
    pushItem('cloudy_day', phase.id === 'sprout' ? randomInt(1, 2, rng) : randomInt(2, 3, rng));
  }

  return stock;
}

export function createInitialShop({
  elapsedSec = 0,
  matchDurationSec = MATCH_DURATION_SEC,
  sabotageEnabled = true,
  rng = Math.random,
} = {}) {
  return {
    items: generateShopStock(elapsedSec, matchDurationSec, sabotageEnabled, rng),
    lastRefreshCycle: Math.floor(elapsedSec / SHOP_REFRESH_INTERVAL_SEC),
    refreshCount: 1,
  };
}

export function createInitialPlayer({
  id,
  name,
  isBot = false,
  avatarColor = '#C86D51',
}) {
  const startWindows = ['east', 'south', 'west'];
  const pots = [];
  for (let i = 0; i < STARTING_POTS; i += 1) {
    pots.push(makeEmptyPot(`pot-${i + 1}`, startWindows[i % startWindows.length]));
  }

  return {
    id,
    name: name?.trim() || 'Gardener',
    isBot,
    avatarColor,
    credits: STARTING_CREDITS,
    points: 0,
    pots,
    seeds: Object.fromEntries(PLANT_ORDER.map((type) => [type, 0])),
    items: {
      fertilizer: 0,
      ladybug: 0,
      cloudy_day: 0,
    },
    harvested: Object.fromEntries(PLANT_ORDER.map((type) => [type, 0])),
    cloudyUntil: 0,
    cloudyBy: null,
  };
}

export function isPlayerCloudy(player, elapsedSec) {
  return Boolean(player && (player.cloudyUntil || 0) > elapsedSec);
}

export function computePotGrowthRate(
  pot,
  { elapsedSec, sunState, isCloudy = false, pollinatedPlants = {} },
) {
  if (!pot || !pot.plantType) {
    return {
      ratePerSec: 0,
      lightLevel: isCloudy ? 'cloudy' : (sunState?.windowLightLevels?.[pot?.window] || 'shade'),
      wilted: false,
      ready: false,
      multipliers: {
        sun: 0,
        pollination: false,
        goldenHour: Boolean(sunState?.isGoldenHour),
        fertilizer: false,
        aphids: false,
        lowHydrationPenalty: false,
        overwatered: false,
        cloudy: isCloudy,
      },
      totalMultiplier: 0,
    };
  }

  const spec = PLANTS[pot.plantType];
  const baseRate = 100 / spec.growTimeSec;
  const rawLight = sunState?.windowLightLevels?.[pot.window] || 'shade';
  const lightLevel = isCloudy ? 'cloudy' : rawLight;
  const wilted = pot.hydration <= 0;
  const ready = pot.growth >= 100;
  const hasFertilizer = (pot.fertilizerUntil || 0) > elapsedSec;
  const hasPollination = Boolean(pollinatedPlants?.[pot.plantType]);
  const hasGoldenHour = Boolean(sunState?.isGoldenHour);
  const hasAphids = (pot.aphids || 0) > 0;
  const isOverwatered = (pot.overwateredUntil || 0) > elapsedSec;
  const lowHydrationPenalty =
    spec.optimalHydrationMin > 0 && pot.hydration > 0 && pot.hydration < spec.optimalHydrationMin;

  if (wilted || ready) {
    return {
      ratePerSec: 0,
      lightLevel,
      wilted,
      ready,
      multipliers: {
        sun: spec.sunFactor[lightLevel] ?? 0,
        pollination: hasPollination,
        goldenHour: hasGoldenHour,
        fertilizer: hasFertilizer,
        aphids: hasAphids,
        lowHydrationPenalty,
        overwatered: isOverwatered,
        cloudy: isCloudy,
      },
      totalMultiplier: 0,
    };
  }

  let totalMultiplier = spec.sunFactor[lightLevel] ?? 0;
  if (hasPollination) totalMultiplier *= POLLINATION_MULTIPLIER;
  if (hasGoldenHour) totalMultiplier *= GOLDEN_HOUR_MULTIPLIER;
  if (hasFertilizer) totalMultiplier *= FERTILIZER_MULTIPLIER;
  if (hasAphids) totalMultiplier *= APHID_GROWTH_PENALTY;
  if (isOverwatered) totalMultiplier *= OVERWATER_GROWTH_PENALTY;
  if (lowHydrationPenalty) totalMultiplier *= 0.35;

  return {
    ratePerSec: baseRate * totalMultiplier,
    lightLevel,
    wilted: false,
    ready: false,
    multipliers: {
      sun: spec.sunFactor[lightLevel] ?? 0,
      pollination: hasPollination,
      goldenHour: hasGoldenHour,
      fertilizer: hasFertilizer,
      aphids: hasAphids,
      lowHydrationPenalty,
      overwatered: isOverwatered,
      cloudy: isCloudy,
    },
    totalMultiplier,
  };
}

export function tickPlayerPots(
  player,
  {
    dtSec,
    elapsedSec,
    matchDurationSec = MATCH_DURATION_SEC,
    speedScale = 1,
    pollinatedPlants = {},
    hasActiveListings = false,
    rng = Math.random,
  },
) {
  const next = clonePlayer(player);
  const events = [];
  const sunState = getSunState(elapsedSec, matchDurationSec);
  const cloudy = isPlayerCloudy(next, elapsedSec);
  const simDt = Math.max(0, dtSec) * speedScale;

  if (!cloudy && next.cloudyBy) {
    next.cloudyBy = null;
  }

  next.pots.forEach((pot) => {
    if (!pot.plantType) return;
    const spec = PLANTS[pot.plantType];

    // Ready plants hold steady until harvested (gentle hydration floor so they don't punish ready players)
    if (pot.growth >= 100) {
      pot.growth = 100;
      return;
    }

    // Drain hydration (faster in direct sun, slower when cloudy)
    const rawLight = sunState.windowLightLevels[pot.window] || 'shade';
    const lightDrainFactor = cloudy ? 0.55 : rawLight === 'direct' ? 1.15 : rawLight === 'partial' ? 0.9 : 0.65;
    const drain = spec.hydrationDrainPerSec * lightDrainFactor * simDt;
    const prevHydration = pot.hydration;
    pot.hydration = Math.max(0, pot.hydration - drain);

    if (prevHydration > 0 && pot.hydration === 0) {
      events.push({
        type: 'wilt',
        message: spec.waterOnlyWhenDry
          ? `${next.name}'s ${spec.name} soil is fully dry — ready to water!`
          : `${next.name}'s ${spec.name} wilted! Water it right away.`,
      });
    }

    // Compute growth rate
    const info = computePotGrowthRate(pot, {
      elapsedSec,
      sunState,
      isCloudy: cloudy,
      pollinatedPlants,
    });

    if (info.ratePerSec > 0) {
      const prevGrowth = pot.growth;
      pot.growth = Math.min(100, pot.growth + info.ratePerSec * simDt);
      if (prevGrowth < 100 && pot.growth >= 100) {
        events.push({
          type: 'ready',
          message: `${next.name}'s ${spec.name} is ready to harvest!`,
        });
      }
    }

    // Random aphid outbreaks (skip during Golden Hour, immunity, or if already infested)
    const isImmune = (pot.ladybugUntil || 0) > elapsedSec;
    if (!sunState.isGoldenHour && !isImmune && pot.aphids === 0 && pot.hydration > 0 && pot.growth < 100) {
      const basePerSec = 0.0045 * spec.aphidChanceWeight;
      if (rng() < basePerSec * simDt) {
        pot.aphids = APHID_OUTBREAK_COUNT;
        events.push({
          type: 'aphid',
          message: `Aphids invaded ${next.name}'s ${spec.name}!`,
        });
      }
    }
  });

  // Anti-softlock rescue grant
  const totalSeeds = PLANT_ORDER.reduce((sum, type) => sum + (next.seeds[type] || 0), 0);
  const plantedPots = next.pots.filter((pot) => Boolean(pot.plantType)).length;
  if (next.credits < PLANTS.succulent.seedCost && totalSeeds === 0 && plantedPots === 0 && !hasActiveListings) {
    next.seeds.succulent = (next.seeds.succulent || 0) + 1;
    events.push({
      type: 'rescue',
      message: `${next.name} received an emergency Succulent seed!`,
    });
  }

  return { player: next, events };
}

export function plantSeed(player, potId, plantType, elapsedSec = 0) {
  if (!PLANTS[plantType]) return { ok: false, error: 'Unknown seed type.' };
  const potIndex = player.pots.findIndex((p) => p.id === potId);
  if (potIndex === -1) return { ok: false, error: 'Pot not found.' };
  if (player.pots[potIndex].plantType) return { ok: false, error: 'Pot already has a plant.' };
  if ((player.seeds[plantType] || 0) < 1) {
    return { ok: false, error: `No ${PLANTS[plantType].name} seeds in your satchel.` };
  }

  const next = clonePlayer(player);
  next.seeds[plantType] -= 1;
  next.pots[potIndex] = {
    ...next.pots[potIndex],
    plantType,
    growth: 0,
    hydration: 100,
    aphids: 0,
    overwateredUntil: 0,
    plantedAtSec: elapsedSec,
  };
  return { ok: true, player: next };
}

export function movePotToWindow(player, potId, targetWindow) {
  if (!WINDOWS.includes(targetWindow)) return { ok: false, error: 'Invalid window.' };
  const potIndex = player.pots.findIndex((p) => p.id === potId);
  if (potIndex === -1) return { ok: false, error: 'Pot not found.' };
  if (player.pots[potIndex].window === targetWindow) return { ok: true, player: clonePlayer(player) };

  const potsInTarget = player.pots.filter((p) => p.window === targetWindow).length;
  if (potsInTarget >= MAX_POTS_PER_WINDOW) {
    return {
      ok: false,
      error: `${WINDOW_META[targetWindow]?.label || targetWindow} is full (max ${MAX_POTS_PER_WINDOW} pots).`,
    };
  }

  const next = clonePlayer(player);
  const oldWindow = next.pots[potIndex].window;
  const existingTargetPots = getWindowPots(next.pots, targetWindow);
  existingTargetPots.forEach((p, idx) => {
    p.windowSlot = idx;
  });

  next.pots[potIndex].window = targetWindow;
  next.pots[potIndex].windowSlot = existingTargetPots.length;

  const remainingOldPots = getWindowPots(next.pots, oldWindow);
  remainingOldPots.forEach((p, idx) => {
    p.windowSlot = idx;
  });
  return { ok: true, player: next };
}

export function waterPot(player, potId, elapsedSec = 0) {
  const potIndex = player.pots.findIndex((p) => p.id === potId);
  if (potIndex === -1) return { ok: false, error: 'Pot not found.' };

  const pot = player.pots[potIndex];
  const spec = pot.plantType ? PLANTS[pot.plantType] : null;
  const isOverwatering = Boolean(spec?.waterOnlyWhenDry && pot.growth < 100 && pot.hydration > 0);

  const next = clonePlayer(player);
  next.pots[potIndex].hydration = 100;
  if (isOverwatering) {
    next.pots[potIndex].overwateredUntil =
      Math.max(next.pots[potIndex].overwateredUntil || 0, elapsedSec) + OVERWATER_DURATION_SEC;
  }
  return { ok: true, player: next, overwatered: isOverwatering };
}

export function swatAphid(player, potId) {
  const potIndex = player.pots.findIndex((p) => p.id === potId);
  if (potIndex === -1) return { ok: false, error: 'Pot not found.' };
  if ((player.pots[potIndex].aphids || 0) <= 0) {
    return { ok: false, error: 'No aphids on this pot.' };
  }

  const next = clonePlayer(player);
  next.pots[potIndex].aphids = Math.max(0, next.pots[potIndex].aphids - 1);
  return { ok: true, player: next, cleared: next.pots[potIndex].aphids === 0 };
}

export function applyLadybug(player, potId, elapsedSec = 0) {
  const potIndex = player.pots.findIndex((p) => p.id === potId);
  if (potIndex === -1) return { ok: false, error: 'Pot not found.' };
  if ((player.items.ladybug || 0) < 1) {
    return { ok: false, error: 'No Ladybug Power-ups owned.' };
  }

  const next = clonePlayer(player);
  next.items.ladybug -= 1;
  next.pots[potIndex].aphids = 0;
  next.pots[potIndex].ladybugUntil = Math.max(next.pots[potIndex].ladybugUntil || 0, elapsedSec) + LADYBUG_IMMUNITY_SEC;
  return { ok: true, player: next };
}

export function applyFertilizer(player, potId, elapsedSec = 0) {
  const potIndex = player.pots.findIndex((p) => p.id === potId);
  if (potIndex === -1) return { ok: false, error: 'Pot not found.' };
  if (!player.pots[potIndex].plantType) return { ok: false, error: 'Plant a seed first.' };
  if (player.pots[potIndex].growth >= 100) return { ok: false, error: 'Plant is already ready to harvest!' };
  if ((player.items.fertilizer || 0) < 1) {
    return { ok: false, error: 'No Bio-Fertilizer owned.' };
  }

  const next = clonePlayer(player);
  next.items.fertilizer -= 1;
  next.pots[potIndex].fertilizerUntil = Math.max(next.pots[potIndex].fertilizerUntil || 0, elapsedSec) + FERTILIZER_DURATION_SEC;
  return { ok: true, player: next };
}

export function harvestPot(player, potId) {
  const potIndex = player.pots.findIndex((p) => p.id === potId);
  if (potIndex === -1) return { ok: false, error: 'Pot not found.' };
  const pot = player.pots[potIndex];
  if (!pot.plantType) return { ok: false, error: 'Pot is empty.' };
  if (pot.growth < 100) return { ok: false, error: 'Plant is not ready yet.' };

  const spec = PLANTS[pot.plantType];
  const next = clonePlayer(player);
  next.points += spec.points;
  next.credits += spec.harvestCredits;
  next.harvested[pot.plantType] = (next.harvested[pot.plantType] || 0) + 1;
  next.pots[potIndex] = makeEmptyPot(pot.id, pot.window, pot.windowSlot ?? 0);

  return {
    ok: true,
    player: next,
    reward: {
      plantType: spec.id,
      plantName: spec.name,
      points: spec.points,
      credits: spec.harvestCredits,
    },
  };
}

export function buyFromShop(player, shop, itemId) {
  const itemSpec = SHOP_ITEMS[itemId];
  if (!itemSpec) return { ok: false, error: 'Item not found.' };
  const stockIndex = (shop?.items || []).findIndex((entry) => entry.itemId === itemId);
  if (stockIndex === -1) return { ok: false, error: 'Item is not stocked right now.' };
  const stockEntry = shop.items[stockIndex];
  if (stockEntry.stock < 1) return { ok: false, error: `${itemSpec.name} is sold out!` };
  if (player.credits < itemSpec.cost) return { ok: false, error: `Need ${itemSpec.cost} Seed Credits.` };
  if (itemId === 'extra_pot' && player.pots.length >= MAX_POTS) {
    return { ok: false, error: `Maximum of ${MAX_POTS} pots reached.` };
  }

  const nextPlayer = clonePlayer(player);
  nextPlayer.credits -= itemSpec.cost;

  if (itemSpec.kind === 'seed') {
    nextPlayer.seeds[itemSpec.plantType] = (nextPlayer.seeds[itemSpec.plantType] || 0) + 1;
  } else if (itemSpec.kind === 'item') {
    nextPlayer.items[itemSpec.inventoryKey] = (nextPlayer.items[itemSpec.inventoryKey] || 0) + 1;
  } else if (itemId === 'extra_pot') {
    const preferredWindow = WINDOWS[nextPlayer.pots.length % WINDOWS.length];
    const countInWindow = (win) => nextPlayer.pots.filter((p) => p.window === win).length;
    const newWindow =
      countInWindow(preferredWindow) < MAX_POTS_PER_WINDOW
        ? preferredWindow
        : WINDOWS.find((win) => countInWindow(win) < MAX_POTS_PER_WINDOW) || preferredWindow;
    const existingInNewWindow = getWindowPots(nextPlayer.pots, newWindow);
    existingInNewWindow.forEach((p, idx) => {
      p.windowSlot = idx;
    });
    nextPlayer.pots.push(
      makeEmptyPot(`pot-${nextPlayer.pots.length + 1}`, newWindow, existingInNewWindow.length),
    );
  }

  const nextShop = {
    ...shop,
    items: shop.items.map((entry, idx) =>
      idx === stockIndex ? { ...entry, stock: entry.stock - 1 } : { ...entry },
    ),
  };

  return { ok: true, player: nextPlayer, shop: nextShop };
}

export function createTradeListing(player, tradeMarket, plantType, price, nowMs = Date.now()) {
  if (!PLANTS[plantType]) return { ok: false, error: 'Invalid seed type.' };
  const numericPrice = Math.round(Number(price));
  if (!Number.isFinite(numericPrice) || numericPrice < MIN_TRADE_PRICE || numericPrice > MAX_TRADE_PRICE) {
    return { ok: false, error: `Price must be between ${MIN_TRADE_PRICE} and ${MAX_TRADE_PRICE} credits.` };
  }
  if ((player.seeds[plantType] || 0) < 1) {
    return { ok: false, error: `You don't have a ${PLANTS[plantType].name} seed to list.` };
  }

  const nextPlayer = clonePlayer(player);
  nextPlayer.seeds[plantType] -= 1;

  const listing = {
    id: `tr-${nowMs}-${Math.floor(Math.random() * 10000)}`,
    sellerId: player.id,
    sellerName: player.name,
    plantType,
    price: numericPrice,
    createdAtMs: nowMs,
  };

  const nextMarket = [...(tradeMarket || []), listing];
  return { ok: true, player: nextPlayer, tradeMarket: nextMarket, listing };
}

export function buyTradeListing(buyer, seller, tradeMarket, listingId) {
  const list = tradeMarket || [];
  const listing = list.find((item) => item.id === listingId);
  if (!listing) return { ok: false, error: 'Listing is no longer available.' };
  if (listing.sellerId === buyer.id) return { ok: false, error: 'Cannot buy your own listing.' };
  if (buyer.credits < listing.price) {
    return { ok: false, error: `Need ${listing.price} Seed Credits.` };
  }

  const nextBuyer = clonePlayer(buyer);
  nextBuyer.credits -= listing.price;
  nextBuyer.seeds[listing.plantType] = (nextBuyer.seeds[listing.plantType] || 0) + 1;

  const nextSeller = clonePlayer(seller);
  nextSeller.credits += listing.price;

  const nextMarket = list.filter((item) => item.id !== listingId);
  return { ok: true, buyer: nextBuyer, seller: nextSeller, tradeMarket: nextMarket, listing };
}

export function cancelTradeListing(player, tradeMarket, listingId) {
  const list = tradeMarket || [];
  const listing = list.find((item) => item.id === listingId);
  if (!listing) return { ok: false, error: 'Listing not found.' };
  if (listing.sellerId !== player.id) return { ok: false, error: 'Not your listing.' };

  const nextPlayer = clonePlayer(player);
  nextPlayer.seeds[listing.plantType] = (nextPlayer.seeds[listing.plantType] || 0) + 1;
  const nextMarket = list.filter((item) => item.id !== listingId);
  return { ok: true, player: nextPlayer, tradeMarket: nextMarket, listing };
}

export function castCloudyDay(caster, target, elapsedSec, sabotageEnabled = true) {
  if (!sabotageEnabled) return { ok: false, error: 'Sabotage is disabled in this match.' };
  if (!target || target.id === caster.id) return { ok: false, error: 'Choose an opponent to cloud over.' };
  if ((caster.items.cloudy_day || 0) < 1) {
    return { ok: false, error: 'No Cloudy Day cards owned.' };
  }

  const nextCaster = clonePlayer(caster);
  nextCaster.items.cloudy_day -= 1;

  const nextTarget = clonePlayer(target);
  const startFrom = Math.max(nextTarget.cloudyUntil || 0, elapsedSec);
  nextTarget.cloudyUntil = startFrom + CLOUDY_DAY_DURATION_SEC;
  nextTarget.cloudyBy = caster.name;

  return { ok: true, caster: nextCaster, target: nextTarget };
}

export function finalizeMatch(players) {
  const nextPlayers = {};
  const standings = [];

  Object.entries(players || {}).forEach(([id, rawPlayer]) => {
    const p = clonePlayer(rawPlayer);
    p.pots = p.pots.map((pot) => {
      if (pot.plantType && pot.growth >= 100) {
        const spec = PLANTS[pot.plantType];
        p.points += spec.points;
        p.credits += spec.harvestCredits;
        p.harvested[pot.plantType] = (p.harvested[pot.plantType] || 0) + 1;
        return makeEmptyPot(pot.id, pot.window, pot.windowSlot ?? 0);
      }
      return pot;
    });
    nextPlayers[id] = p;
    standings.push(p);
  });

  standings.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.credits !== a.credits) return b.credits - a.credits;
    const totalA = Object.values(a.harvested || {}).reduce((s, v) => s + v, 0);
    const totalB = Object.values(b.harvested || {}).reduce((s, v) => s + v, 0);
    return totalB - totalA;
  });

  return { players: nextPlayers, standings };
}

export function mergeOnlineLocalPots(prevPots = [], remotePots = []) {
  const prevById = new Map(prevPots.map((pot) => [pot.id, pot]));
  const remoteIds = new Set(remotePots.map((pot) => pot.id));
  const merged = remotePots.map((pot) => prevById.get(pot.id) || { ...pot });
  prevPots.forEach((pot) => {
    if (!remoteIds.has(pot.id)) {
      merged.push(pot);
    }
  });
  return merged;
}
