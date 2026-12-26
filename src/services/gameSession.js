import {
  doc,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase.js';
import {
  BOT_PROFILES,
  DURATION_PRESETS,
  SHOP_REFRESH_INTERVAL_SEC,
} from '../game/constants.js';
import {
  buyFromShop,
  buyTradeListing,
  cancelTradeListing,
  castCloudyDay,
  createInitialPlayer,
  createInitialShop,
  createTradeListing,
  finalizeMatch,
  generateShopStock,
} from '../game/engine.js';

const ROOMS_COLLECTION = 'rooms';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode() {
  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

function makeFeedEntry(type, message) {
  return {
    id: `ev-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    type,
    message,
    atMs: Date.now(),
  };
}

function trimFeed(feed = []) {
  return feed.slice(-24);
}

export function createLocalMatchState({
  playerName,
  avatarColor,
  botCount = 2,
  durationPreset = 'standard',
  sabotageEnabled = true,
}) {
  const preset = DURATION_PRESETS[durationPreset] || DURATION_PRESETS.standard;
  const localPlayerId = 'player-local';
  const players = {
    [localPlayerId]: createInitialPlayer({
      id: localPlayerId,
      name: playerName || 'You',
      isBot: false,
      avatarColor,
    }),
  };

  const count = Math.min(3, Math.max(1, botCount));
  for (let i = 0; i < count; i += 1) {
    const profile = BOT_PROFILES[i % BOT_PROFILES.length];
    const botId = `bot-${i + 1}`;
    players[botId] = createInitialPlayer({
      id: botId,
      name: profile.name,
      isBot: true,
      avatarColor: profile.color,
    });
  }

  return {
    mode: 'local',
    roomCode: null,
    status: 'playing',
    hostId: localPlayerId,
    localPlayerId,
    durationPreset: preset.id,
    matchDurationSec: preset.seconds,
    speedScale: preset.speedScale,
    sabotageEnabled,
    startedAtMs: Date.now(),
    elapsedSec: 0,
    players,
    shop: createInitialShop({
      elapsedSec: 0,
      matchDurationSec: preset.seconds,
      sabotageEnabled,
    }),
    tradeMarket: [],
    feed: [
      makeFeedEntry('system', `Match started! ${count + 1} gardeners racing for Bloom Points.`),
    ],
    standings: null,
  };
}

function ensureFirebase() {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not configured. Add your VITE_FIREBASE_* values to .env first.');
  }
}

export async function createOnlineRoom({
  hostId,
  hostName,
  avatarColor,
  durationPreset = 'standard',
  sabotageEnabled = true,
}) {
  ensureFirebase();
  const preset = DURATION_PRESETS[durationPreset] || DURATION_PRESETS.standard;
  const roomCode = generateRoomCode();
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  const hostPlayer = createInitialPlayer({
    id: hostId,
    name: hostName || 'Host',
    isBot: false,
    avatarColor,
  });

  const roomData = {
    roomCode,
    status: 'waiting',
    hostId,
    durationPreset: preset.id,
    matchDurationSec: preset.seconds,
    speedScale: preset.speedScale,
    sabotageEnabled,
    startedAtMs: null,
    createdAtMs: Date.now(),
    players: {
      [hostId]: hostPlayer,
    },
    shop: createInitialShop({
      elapsedSec: 0,
      matchDurationSec: preset.seconds,
      sabotageEnabled,
    }),
    tradeMarket: [],
    feed: [makeFeedEntry('system', `${hostPlayer.name} opened room ${roomCode}.`)],
    standings: null,
  };

  await setDoc(roomRef, roomData);
  return roomData;
}

export async function joinOnlineRoom({ roomCode, playerId, playerName, avatarColor }) {
  ensureFirebase();
  const code = roomCode.trim().toUpperCase();
  if (!code) throw new Error('Enter a valid room code.');
  const roomRef = doc(db, ROOMS_COLLECTION, code);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) {
      throw new Error(`Room "${code}" not found.`);
    }
    const data = snap.data();
    const existingPlayers = data.players || {};

    if (existingPlayers[playerId]) {
      return data;
    }
    if (data.status !== 'waiting') {
      throw new Error('This match has already started.');
    }
    if (Object.keys(existingPlayers).length >= 4) {
      throw new Error('Room is full (max 4 players).');
    }

    const joined = createInitialPlayer({
      id: playerId,
      name: playerName || 'Gardener',
      isBot: false,
      avatarColor,
    });
    const nextFeed = trimFeed([
      ...(data.feed || []),
      makeFeedEntry('system', `${joined.name} joined the room.`),
    ]);

    tx.update(roomRef, {
      [`players.${playerId}`]: joined,
      feed: nextFeed,
    });

    return {
      ...data,
      players: { ...existingPlayers, [playerId]: joined },
      feed: nextFeed,
    };
  });
}

export async function addOnlineBot(roomCode) {
  ensureFirebase();
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) throw new Error('Room not found.');
    const data = snap.data();
    const existing = data.players || {};
    const keys = Object.keys(existing);
    if (data.status !== 'waiting') throw new Error('Match already started.');
    if (keys.length >= 4) throw new Error('Room is full (4 players max).');

    const botIndex = keys.filter((k) => existing[k].isBot).length;
    const profile = BOT_PROFILES[botIndex % BOT_PROFILES.length];
    const botId = `bot-${Date.now() % 100000}-${botIndex + 1}`;
    const bot = createInitialPlayer({
      id: botId,
      name: profile.name,
      isBot: true,
      avatarColor: profile.color,
    });
    const nextFeed = trimFeed([
      ...(data.feed || []),
      makeFeedEntry('system', `AI rival ${bot.name} joined the windowboxes.`),
    ]);

    tx.update(roomRef, {
      [`players.${botId}`]: bot,
      feed: nextFeed,
    });
  });
}

export async function startOnlineMatch(roomCode) {
  ensureFirebase();
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) throw new Error('Room not found.');
    const data = snap.data();
    const playerCount = Object.keys(data.players || {}).length;
    if (playerCount < 2) {
      throw new Error('Need at least 2 players (or add an AI rival) to start.');
    }
    const nextFeed = trimFeed([
      ...(data.feed || []),
      makeFeedEntry('system', 'Match started! Race for the most Bloom Points.'),
    ]);
    tx.update(roomRef, {
      status: 'playing',
      startedAtMs: Date.now(),
      shop: createInitialShop({
        elapsedSec: 0,
        matchDurationSec: data.matchDurationSec,
        sabotageEnabled: data.sabotageEnabled,
      }),
      feed: nextFeed,
    });
  });
}

export function subscribeOnlineRoom(roomCode, onData, onError) {
  if (!isFirebaseConfigured || !db) return () => {};
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  return onSnapshot(
    roomRef,
    (snap) => {
      if (snap.exists()) {
        onData(snap.data());
      } else if (onError) {
        onError(new Error('Room was closed or removed.'));
      }
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

export async function syncOnlinePlayer(roomCode, playerId, player) {
  if (!isFirebaseConfigured || !db || !roomCode) return;
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  await updateDoc(roomRef, {
    [`players.${playerId}`]: player,
  });
}

export async function txBuyFromShop(roomCode, playerId, itemId, latestLocalPlayer) {
  ensureFirebase();
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return { ok: false, error: 'Room not found.' };
    const data = snap.data();
    const currentPlayer = latestLocalPlayer || data.players?.[playerId];
    if (!currentPlayer) return { ok: false, error: 'Player not found.' };

    const res = buyFromShop(currentPlayer, data.shop, itemId);
    if (!res.ok) return res;

    tx.update(roomRef, {
      [`players.${playerId}`]: res.player,
      shop: res.shop,
    });
    return res;
  });
}

export async function txCreateTradeListing(roomCode, playerId, plantType, price, latestLocalPlayer) {
  ensureFirebase();
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return { ok: false, error: 'Room not found.' };
    const data = snap.data();
    const currentPlayer = latestLocalPlayer || data.players?.[playerId];
    const res = createTradeListing(currentPlayer, data.tradeMarket || [], plantType, price, Date.now());
    if (!res.ok) return res;

    const nextFeed = trimFeed([
      ...(data.feed || []),
      makeFeedEntry('trade', `${currentPlayer.name} listed a ${plantType.replace('_', ' ')} seed for ${res.listing.price}c.`),
    ]);

    tx.update(roomRef, {
      [`players.${playerId}`]: res.player,
      tradeMarket: res.tradeMarket,
      feed: nextFeed,
    });
    return res;
  });
}

export async function txBuyTradeListing(roomCode, buyerId, listingId, latestBuyer) {
  ensureFirebase();
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return { ok: false, error: 'Room not found.' };
    const data = snap.data();
    const listing = (data.tradeMarket || []).find((l) => l.id === listingId);
    if (!listing) return { ok: false, error: 'Listing already sold.' };
    const buyer = latestBuyer || data.players?.[buyerId];
    const seller = data.players?.[listing.sellerId];
    if (!buyer || !seller) return { ok: false, error: 'Player unavailable.' };

    const res = buyTradeListing(buyer, seller, data.tradeMarket || [], listingId);
    if (!res.ok) return res;

    const nextFeed = trimFeed([
      ...(data.feed || []),
      makeFeedEntry('trade', `${buyer.name} bought a ${listing.plantType.replace('_', ' ')} seed from ${seller.name}!`),
    ]);

    tx.update(roomRef, {
      [`players.${buyerId}`]: res.buyer,
      [`players.${listing.sellerId}`]: res.seller,
      tradeMarket: res.tradeMarket,
      feed: nextFeed,
    });
    return res;
  });
}

export async function txCancelTradeListing(roomCode, playerId, listingId, latestLocalPlayer) {
  ensureFirebase();
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return { ok: false, error: 'Room not found.' };
    const data = snap.data();
    const player = latestLocalPlayer || data.players?.[playerId];
    const res = cancelTradeListing(player, data.tradeMarket || [], listingId);
    if (!res.ok) return res;

    tx.update(roomRef, {
      [`players.${playerId}`]: res.player,
      tradeMarket: res.tradeMarket,
    });
    return res;
  });
}

export async function txCastCloudyDay(roomCode, casterId, targetId, elapsedSec, latestCaster) {
  ensureFirebase();
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return { ok: false, error: 'Room not found.' };
    const data = snap.data();
    const caster = latestCaster || data.players?.[casterId];
    const target = data.players?.[targetId];
    const res = castCloudyDay(caster, target, elapsedSec, data.sabotageEnabled);
    if (!res.ok) return res;

    const nextFeed = trimFeed([
      ...(data.feed || []),
      makeFeedEntry('cloudy', `${caster.name} dropped a Cloudy Day on ${target.name} (30s)!`),
    ]);

    tx.update(roomRef, {
      [`players.${casterId}`]: res.caster,
      [`players.${targetId}`]: res.target,
      feed: nextFeed,
    });
    return res;
  });
}

export async function txRefreshOnlineShop(roomCode, elapsedSec) {
  ensureFirebase();
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const data = snap.data();
    const cycle = Math.floor(elapsedSec / SHOP_REFRESH_INTERVAL_SEC);
    if ((data.shop?.lastRefreshCycle ?? -1) >= cycle) return;

    const nextShop = {
      items: generateShopStock(elapsedSec, data.matchDurationSec, data.sabotageEnabled),
      lastRefreshCycle: cycle,
      refreshCount: (data.shop?.refreshCount || 1) + 1,
    };
    const nextFeed = trimFeed([
      ...(data.feed || []),
      makeFeedEntry('shop', 'The central Shop refreshed with new seeds & items!'),
    ]);
    tx.update(roomRef, { shop: nextShop, feed: nextFeed });
  });
}

export async function txFinishOnlineMatch(roomCode) {
  ensureFirebase();
  const roomRef = doc(db, ROOMS_COLLECTION, roomCode);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const data = snap.data();
    if (data.status === 'finished') return;
    const result = finalizeMatch(data.players || {});
    tx.update(roomRef, {
      status: 'finished',
      players: result.players,
      standings: result.standings,
      feed: trimFeed([
        ...(data.feed || []),
        makeFeedEntry('system', `Time's up! ${result.standings[0]?.name || 'Winner'} wins Windowbox Wars!`),
      ]),
    });
  });
}
