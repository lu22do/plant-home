import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lobby } from './components/Lobby.jsx';
import { MarketSidebar } from './components/MarketSidebar.jsx';
import { ResultsModal } from './components/ResultsModal.jsx';
import { RivalsPanel } from './components/RivalsPanel.jsx';
import { RulesModal } from './components/RulesModal.jsx';
import { SunTracker } from './components/SunTracker.jsx';
import { WindowboxGrid } from './components/WindowboxGrid.jsx';
import { runBotTurn } from './game/bots.js';
import {
  AVATAR_COLORS,
  MATCH_SPEED_SCALE,
  PLANTS,
  SHOP_ITEMS,
  SHOP_REFRESH_INTERVAL_SEC,
  WINDOW_META,
} from './game/constants.js';
import {
  buyFromShop,
  castCloudyDay,
  finalizeMatch,
  generateShopStock,
  getActivePollinatedPlants,
  getMatchPhase,
  getSunState,
  harvestPot,
  isPlayerCloudy,
  mergeOnlineLocalPots,
  movePotToWindow,
  plantSeed,
  swatAphid,
  tickPlayerPots,
  applyFertilizer,
  applyLadybug,
  waterPot,
} from './game/engine.js';
import { playSound } from './game/sound.js';
import {
  addOnlineBot,
  createLocalMatchState,
  createOnlineRoom,
  joinOnlineRoom,
  startOnlineMatch,
  subscribeOnlineRoom,
  syncOnlinePlayer,
  txBuyFromShop,
  txCastCloudyDay,
  txFinishOnlineMatch,
  txRefreshOnlineShop,
} from './services/gameSession.js';

function getOrCreatePlayerId() {
  try {
    const key = 'windowbox_wars_player_id';
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const generated = `p-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(key, generated);
    return generated;
  } catch {
    return `p-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function makeFeedItem(type, message) {
  return {
    id: `ev-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    type,
    message,
    atMs: Date.now(),
  };
}

function pushFeed(feed, items) {
  if (!items || items.length === 0) return feed || [];
  return [...(feed || []), ...items].slice(-24);
}

const WIDE_LAYOUT_QUERY = '(min-width: 1440px)';

function useIsWideLayout() {
  const [isWide, setIsWide] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(WIDE_LAYOUT_QUERY).matches : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia(WIDE_LAYOUT_QUERY);
    const onChange = (event) => setIsWide(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isWide;
}

export default function App() {
  const isWideLayout = useIsWideLayout();
  const [playerName, setPlayerName] = useState('Gardener');
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0].hex);
  const [onlinePlayerId] = useState(() => getOrCreatePlayerId());

  const [game, setGame] = useState(null);
  const [lastLocalConfig, setLastLocalConfig] = useState(null);
  const [sidebarTab, setSidebarTab] = useState('shop');
  const [rulesOpen, setRulesOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState(null);
  const [lobbyError, setLobbyError] = useState('');
  const [busy, setBusy] = useState(false);

  const toastTimerRef = useRef(null);
  const gameRef = useRef(null);
  const botTickRef = useRef(0);
  const syncTickRef = useRef(0);
  const goldenPlayedRef = useRef(false);
  const unsubRef = useRef(null);

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const cleanupOnlineSub = useCallback(() => {
    if (unsubRef.current) {
      unsubRef.current();
      unsubRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    cleanupOnlineSub();
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, [cleanupOnlineSub]);

  // Subscribe to online room updates cleanly
  const attachRoomSubscription = useCallback(
    (roomCode) => {
      cleanupOnlineSub();
      unsubRef.current = subscribeOnlineRoom(
        roomCode,
        (remote) => {
          setGame((prev) => {
            const elapsedSec = remote.startedAtMs
              ? Math.min(
                  remote.matchDurationSec,
                  Math.max(0, (Date.now() - remote.startedAtMs) / 1000),
                )
              : 0;
            // Preserve local player's fresher pot simulation while playing online
            const mergedPlayers = { ...(remote.players || {}) };
            if (prev?.mode === 'online' && prev.status === 'playing' && remote.status === 'playing') {
              const prevLocal = prev.players?.[onlinePlayerId];
              const remoteLocal = remote.players?.[onlinePlayerId];
              if (prevLocal && remoteLocal) {
                mergedPlayers[onlinePlayerId] = {
                  ...remoteLocal,
                  pots: mergeOnlineLocalPots(prevLocal.pots, remoteLocal.pots),
                };
              }
            }

            return {
              mode: 'online',
              roomCode: remote.roomCode,
              status: remote.status,
              hostId: remote.hostId,
              localPlayerId: onlinePlayerId,
              durationPreset: remote.durationPreset,
              matchDurationSec: remote.matchDurationSec,
              speedScale: remote.speedScale ?? MATCH_SPEED_SCALE,
              sabotageEnabled: Boolean(remote.sabotageEnabled),
              startedAtMs: remote.startedAtMs,
              elapsedSec,
              players: mergedPlayers,
              shop: remote.shop,
              feed: remote.feed || [],
              standings: remote.standings || null,
            };
          });
        },
        (err) => {
          setLobbyError(err.message || 'Connection to room lost.');
        },
      );
    },
    [cleanupOnlineSub, onlinePlayerId],
  );

  // Main simulation loop (local mode runs full match; online mode ticks local player + host runs bots/shop/finish)
  const gameMode = game?.mode || null;
  const gameStatus = game?.status || null;

  useEffect(() => {
    if (!gameMode || gameStatus !== 'playing') return undefined;
    botTickRef.current = 0;
    syncTickRef.current = 0;

    const TICK_MS = 250;
    const interval = setInterval(() => {
      const current = gameRef.current;
      if (!current || current.status !== 'playing') return;

      const dtSec = TICK_MS / 1000;
      const nextElapsed = current.startedAtMs
        ? Math.min(current.matchDurationSec, Math.max(0, (Date.now() - current.startedAtMs) / 1000))
        : Math.min(current.matchDurationSec, current.elapsedSec + dtSec);

      const sunNow = getSunState(nextElapsed, current.matchDurationSec);
      if (sunNow.isGoldenHour && !goldenPlayedRef.current) {
        goldenPlayedRef.current = true;
        playSound('golden', muted);
        showToast('✨ Golden Hour! All windows direct & 2× growth speed!', 'gold');
      }

      if (current.mode === 'local') {
        const pollinated = getActivePollinatedPlants(current.players);
        const nextPlayers = {};
        const newEvents = [];

        Object.entries(current.players).forEach(([id, p]) => {
          const ticked = tickPlayerPots(p, {
            dtSec,
            elapsedSec: nextElapsed,
            matchDurationSec: current.matchDurationSec,
            speedScale: current.speedScale,
            pollinatedPlants: pollinated,
          });
          nextPlayers[id] = ticked.player;
          ticked.events.forEach((ev) => {
            if (id === current.localPlayerId || ev.type === 'rescue') {
              newEvents.push(makeFeedItem(ev.type, ev.message));
            }
          });
        });

        let nextShop = current.shop;

        // Refresh shared Shop every 60s
        const cycle = Math.floor(nextElapsed / SHOP_REFRESH_INTERVAL_SEC);
        if (cycle > (nextShop?.lastRefreshCycle ?? 0)) {
          nextShop = {
            items: generateShopStock(nextElapsed, current.matchDurationSec, current.sabotageEnabled),
            lastRefreshCycle: cycle,
            refreshCount: (nextShop?.refreshCount || 1) + 1,
          };
          newEvents.push(makeFeedItem('shop', '🏪 The central Shop refreshed with new seeds & items!'));
        }

        // Bot AI decisions every ~2.25s
        botTickRef.current += TICK_MS;
        if (botTickRef.current >= 2250) {
          botTickRef.current = 0;
          const workingState = {
            ...current,
            elapsedSec: nextElapsed,
            players: nextPlayers,
            shop: nextShop,
          };
          Object.values(nextPlayers)
            .filter((p) => p.isBot)
            .forEach((bot) => {
              const turn = runBotTurn(bot.id, workingState);
              if (turn.changed) {
                nextPlayers[bot.id] = turn.bot;
                nextShop = turn.shop;
                if (turn.updatedOthers) {
                  Object.entries(turn.updatedOthers).forEach(([oid, op]) => {
                    nextPlayers[oid] = op;
                  });
                }
                turn.events.forEach((ev) => {
                  newEvents.push(makeFeedItem(ev.type, ev.message));
                });
                workingState.players = nextPlayers;
                workingState.shop = nextShop;
              }
            });
        }

        // Check match end
        if (nextElapsed >= current.matchDurationSec) {
          const finished = finalizeMatch(nextPlayers);
          playSound('harvest', muted);
          setGame({
            ...current,
            status: 'finished',
            elapsedSec: current.matchDurationSec,
            players: finished.players,
            shop: nextShop,
            standings: finished.standings,
            feed: pushFeed(current.feed, [
              ...newEvents,
              makeFeedItem('system', `Time's up! ${finished.standings[0]?.name || 'Winner'} wins!`),
            ]),
          });
          return;
        }

        setGame({
          ...current,
          elapsedSec: nextElapsed,
          players: nextPlayers,
          shop: nextShop,
          feed: pushFeed(current.feed, newEvents),
        });
      } else if (current.mode === 'online') {
        const myId = current.localPlayerId;
        const myPlayer = current.players?.[myId];
        if (!myPlayer) return;

        const pollinated = getActivePollinatedPlants(current.players);
        const myTick = tickPlayerPots(myPlayer, {
          dtSec,
          elapsedSec: nextElapsed,
          matchDurationSec: current.matchDurationSec,
          speedScale: current.speedScale,
          pollinatedPlants: pollinated,
        });

        const nextPlayers = {
          ...current.players,
          [myId]: myTick.player,
        };

        const isHost = current.hostId === myId;
        if (isHost) {
          Object.values(current.players)
            .filter((p) => p.isBot)
            .forEach((bot) => {
              const bTick = tickPlayerPots(bot, {
                dtSec,
                elapsedSec: nextElapsed,
                matchDurationSec: current.matchDurationSec,
                speedScale: current.speedScale,
                pollinatedPlants: pollinated,
              });
              nextPlayers[bot.id] = bTick.player;
            });
        }

        setGame({
          ...current,
          elapsedSec: nextElapsed,
          players: nextPlayers,
        });

        // Periodic sync to Firestore (~1.5s)
        syncTickRef.current += TICK_MS;
        if (syncTickRef.current >= 1500) {
          syncTickRef.current = 0;
          syncOnlinePlayer(current.roomCode, myId, myTick.player).catch(() => {});

          if (isHost) {
            const cycle = Math.floor(nextElapsed / SHOP_REFRESH_INTERVAL_SEC);
            if (cycle > (current.shop?.lastRefreshCycle ?? 0)) {
              txRefreshOnlineShop(current.roomCode, nextElapsed).catch(() => {});
            }
            Object.values(nextPlayers)
              .filter((p) => p.isBot)
              .forEach((bot) => {
                const turn = runBotTurn(bot.id, { ...current, elapsedSec: nextElapsed, players: nextPlayers });
                const toSave = turn.changed ? turn.bot : bot;
                syncOnlinePlayer(current.roomCode, bot.id, toSave).catch(() => {});
              });
          }
        }

        if (isHost && nextElapsed >= current.matchDurationSec) {
          txFinishOnlineMatch(current.roomCode).catch(() => {});
        }
      }
    }, TICK_MS);

    return () => clearInterval(interval);
  }, [gameMode, gameStatus, muted, showToast]);

  // Lobby handlers
  const handleStartLocal = (config) => {
    cleanupOnlineSub();
    setLobbyError('');
    goldenPlayedRef.current = false;
    setLastLocalConfig(config);
    setSidebarTab('shop');
    setGame(
      createLocalMatchState({
        playerName,
        avatarColor,
        ...config,
      }),
    );
  };

  const handleCreateOnline = async ({ durationPreset, sabotageEnabled }) => {
    setLobbyError('');
    setBusy(true);
    try {
      const room = await createOnlineRoom({
        hostId: onlinePlayerId,
        hostName: playerName,
        avatarColor,
        durationPreset,
        sabotageEnabled,
      });
      goldenPlayedRef.current = false;
      setSidebarTab('shop');
      setGame({
        mode: 'online',
        localPlayerId: onlinePlayerId,
        elapsedSec: 0,
        ...room,
      });
      attachRoomSubscription(room.roomCode);
    } catch (err) {
      setLobbyError(err.message || 'Could not create online room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinOnline = async (code) => {
    setLobbyError('');
    setBusy(true);
    try {
      const room = await joinOnlineRoom({
        roomCode: code,
        playerId: onlinePlayerId,
        playerName,
        avatarColor,
      });
      goldenPlayedRef.current = false;
      setSidebarTab('shop');
      setGame({
        mode: 'online',
        localPlayerId: onlinePlayerId,
        elapsedSec: 0,
        ...room,
      });
      attachRoomSubscription(room.roomCode);
    } catch (err) {
      setLobbyError(err.message || 'Could not join room.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddOnlineBot = async () => {
    if (!game?.roomCode) return;
    setLobbyError('');
    setBusy(true);
    try {
      await addOnlineBot(game.roomCode);
    } catch (err) {
      setLobbyError(err.message || 'Could not add AI rival.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartOnline = async () => {
    if (!game?.roomCode) return;
    setLobbyError('');
    setBusy(true);
    try {
      await startOnlineMatch(game.roomCode);
    } catch (err) {
      setLobbyError(err.message || 'Could not start match.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveMatch = () => {
    cleanupOnlineSub();
    setLobbyError('');
    goldenPlayedRef.current = false;
    setGame(null);
  };

  // Player-scoped action updater (local + immediate Firestore sync)
  const updateLocalPlayer = useCallback(
    (mutator, { sound, feedMsg, toastMsg, toastTone = 'info' } = {}) => {
      const current = gameRef.current;
      if (!current || current.status !== 'playing') return;
      const myId = current.localPlayerId;
      const myPlayer = current.players?.[myId];
      if (!myPlayer) return;

      const res = mutator(myPlayer, current);
      if (!res.ok) {
        if (res.error) showToast(res.error, 'error');
        return;
      }

      if (sound) playSound(sound, muted);
      if (toastMsg) {
        const resolvedToast = typeof toastMsg === 'function' ? toastMsg(res) : toastMsg;
        if (resolvedToast) showToast(resolvedToast, toastTone);
      }

      setGame((prev) => {
        if (!prev) return prev;
        const msg = typeof feedMsg === 'function' ? feedMsg(res) : feedMsg;
        return {
          ...prev,
          players: { ...prev.players, [myId]: res.player },
          feed: msg ? pushFeed(prev.feed, [makeFeedItem('action', msg)]) : prev.feed,
        };
      });

      if (current.mode === 'online') {
        syncOnlinePlayer(current.roomCode, myId, res.player).catch(() => {});
      }
    },
    [muted, showToast],
  );

  // Action handlers
  const handleMovePot = (potId, targetWindow) => {
    updateLocalPlayer((p) => movePotToWindow(p, potId, targetWindow), { sound: 'move' });
  };

  const handlePlantSeed = (potId, plantType) => {
    updateLocalPlayer(
      (p, cur) => plantSeed(p, potId, plantType, cur.elapsedSec),
      {
        sound: 'plant',
        toastMsg: `Planted ${PLANTS[plantType].emoji} ${PLANTS[plantType].name}!`,
      },
    );
  };

  const handleWaterPot = (potId) => {
    updateLocalPlayer((p, cur) => waterPot(p, potId, cur.elapsedSec), {
      sound: 'water',
      toastTone: 'error',
      toastMsg: (res) =>
        res.overwatered
          ? '💧 Overwatered! Wait until Zanzibar Gem reaches 0% water first.'
          : null,
    });
  };

  const handleSwatAphid = (potId) => {
    updateLocalPlayer((p) => swatAphid(p, potId), {
      sound: 'swat',
      toastMsg: (res) => (res.cleared ? 'All aphids cleared! 🌿' : 'Squished an aphid!'),
    });
  };

  const handleUseLadybug = (potId) => {
    updateLocalPlayer(
      (p, cur) => applyLadybug(p, potId, cur.elapsedSec),
      {
        sound: 'buy',
        toastMsg: '🐞 Ladybug deployed! 90s pest immunity.',
      },
    );
  };

  const handleUseFertilizer = (potId) => {
    updateLocalPlayer(
      (p, cur) => applyFertilizer(p, potId, cur.elapsedSec),
      {
        sound: 'buy',
        toastMsg: '🧪 Bio-Fertilizer applied! 1.5× speed for 90s.',
      },
    );
  };

  const handleHarvestPot = (potId) => {
    updateLocalPlayer((p) => harvestPot(p, potId), {
      sound: 'harvest',
      toastTone: 'gold',
      toastMsg: (res) =>
        `Harvested ${res.reward.plantName}! +${res.reward.points} pts & +${res.reward.credits}c`,
      feedMsg: (res) =>
        `${playerName || 'You'} harvested a ${res.reward.plantName} (+${res.reward.points} pts)!`,
    });
  };

  const handleBuyShopItem = async (itemId) => {
    const current = gameRef.current;
    if (!current || current.status !== 'playing') return;
    const myId = current.localPlayerId;
    const spec = SHOP_ITEMS[itemId];

    if (current.mode === 'online') {
      const res = await txBuyFromShop(current.roomCode, myId, itemId, current.players[myId]);
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      playSound('buy', muted);
      if (itemId === 'extra_pot') {
        const addedPot = res.player.pots[res.player.pots.length - 1];
        const winLabel = addedPot ? WINDOW_META[addedPot.window]?.label : null;
        showToast(
          winLabel
            ? `Bought ${spec.emoji} ${spec.name}! Added to ${winLabel}.`
            : `Bought ${spec.emoji} ${spec.name}!`,
        );
      } else {
        showToast(`Bought ${spec.emoji} ${spec.name}!`);
      }
      setGame((prev) => {
        if (!prev || prev.status !== 'playing') return prev;
        const prevLocal = prev.players?.[myId];
        const mergedLocal = prevLocal
          ? {
              ...res.player,
              pots: mergeOnlineLocalPots(prevLocal.pots, res.player.pots),
            }
          : res.player;
        return {
          ...prev,
          players: { ...prev.players, [myId]: mergedLocal },
          shop: res.shop,
        };
      });
      return;
    }

    const res = buyFromShop(current.players[myId], current.shop, itemId);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    playSound('buy', muted);
    if (itemId === 'extra_pot') {
      const addedPot = res.player.pots[res.player.pots.length - 1];
      const winLabel = addedPot ? WINDOW_META[addedPot.window]?.label : null;
      showToast(
        winLabel
          ? `Bought ${spec.emoji} ${spec.name}! Added to ${winLabel}.`
          : `Bought ${spec.emoji} ${spec.name}!`,
      );
    } else {
      showToast(`Bought ${spec.emoji} ${spec.name}!`);
    }
    setGame((prev) => ({
      ...prev,
      players: { ...prev.players, [myId]: res.player },
      shop: res.shop,
    }));
  };

  const handleCastCloudyDay = async (targetId) => {
    const current = gameRef.current;
    if (!current || current.status !== 'playing') return;
    const myId = current.localPlayerId;

    if (current.mode === 'online') {
      const res = await txCastCloudyDay(current.roomCode, myId, targetId, current.elapsedSec, current.players[myId]);
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      playSound('cloudy', muted);
      showToast(`☁️ Cloudy Day dropped on ${res.target.name}!`);
      return;
    }

    const res = castCloudyDay(
      current.players[myId],
      current.players[targetId],
      current.elapsedSec,
      current.sabotageEnabled,
    );
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    playSound('cloudy', muted);
    showToast(`☁️ Cloudy Day dropped on ${res.target.name} (30s)!`);
    setGame((prev) => ({
      ...prev,
      players: {
        ...prev.players,
        [myId]: res.caster,
        [targetId]: res.target,
      },
      feed: pushFeed(prev.feed, [
        makeFeedItem('cloudy', `${res.caster.name} dropped a Cloudy Day on ${res.target.name} (30s)!`),
      ]),
    }));
  };

  const localPlayer = game?.players?.[game.localPlayerId] || null;

  const pollinatedPlants = useMemo(
    () => getActivePollinatedPlants(game?.players || {}),
    [game?.players],
  );

  // Lobby or Waiting Room
  if (!game || game.status === 'waiting' || !localPlayer) {
    return (
      <>
        <Lobby
          playerName={playerName}
          onPlayerNameChange={setPlayerName}
          avatarColor={avatarColor}
          onAvatarColorChange={setAvatarColor}
          onStartLocal={handleStartLocal}
          onCreateOnline={handleCreateOnline}
          onJoinOnline={handleJoinOnline}
          waitingRoom={game?.status === 'waiting' ? game : null}
          localPlayerId={onlinePlayerId}
          onAddOnlineBot={handleAddOnlineBot}
          onStartOnline={handleStartOnline}
          onLeaveWaitingRoom={handleLeaveMatch}
          error={lobbyError}
          busy={busy}
          onOpenRules={() => setRulesOpen(true)}
        />
        <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      </>
    );
  }

  const phase = getMatchPhase(game.elapsedSec, game.matchDurationSec);
  const sunState = getSunState(game.elapsedSec, game.matchDurationSec);
  const cloudy = isPlayerCloudy(localPlayer, game.elapsedSec);
  const cloudyRemainingSec = cloudy ? Math.max(0, (localPlayer.cloudyUntil || 0) - game.elapsedSec) : 0;
  const activePollinationList = Object.entries(pollinatedPlants)
    .filter(([k, v]) => k !== 'counts' && v)
    .map(([k]) => PLANTS[k]);

  return (
    <div className="min-h-screen flex flex-col">
      <SunTracker
        elapsedSec={game.elapsedSec}
        matchDurationSec={game.matchDurationSec}
        phase={phase}
        sunState={sunState}
        cloudyRemainingSec={cloudyRemainingSec}
        cloudyBy={localPlayer.cloudyBy}
        credits={localPlayer.credits}
        points={localPlayer.points}
        muted={muted}
        onToggleMute={() => setMuted((m) => !m)}
        onOpenRules={() => setRulesOpen(true)}
        onLeaveMatch={handleLeaveMatch}
        roomCode={game.roomCode}
      />

      <main
        className={`flex-1 w-full max-w-[1680px] mx-auto px-3 sm:px-5 py-4 grid gap-4 items-start ${
          isWideLayout ? 'grid-cols-[256px_1fr_304px]' : 'lg:grid-cols-[1fr_340px]'
        }`}
      >
        {isWideLayout && (
          <aside className="rounded-3xl bg-white/88 border border-soil/15 shadow-sm flex flex-col overflow-hidden sticky top-[116px] max-h-[calc(100vh-132px)]">
            <div className="px-3.5 py-2.5 bg-cream border-b border-soil/10 flex items-center gap-1.5 text-xs font-extrabold text-forest">
              <span>🏆</span>
              <span>Rivals & Feed</span>
            </div>
            <div className="p-3.5 overflow-y-auto flex-1">
              <RivalsPanel
                player={localPlayer}
                players={game.players}
                feed={game.feed}
                elapsedSec={game.elapsedSec}
                sabotageEnabled={game.sabotageEnabled}
                pollinatedPlants={pollinatedPlants}
                onCastCloudyDay={handleCastCloudyDay}
                feedMaxHeightClass="max-h-80"
              />
            </div>
          </aside>
        )}

        <div className="space-y-3">
          {/* Active Pollination indicator strip */}
          {activePollinationList.length > 0 && (
            <div className="rounded-2xl bg-amber-sun/18 border border-amber-sun/45 px-3.5 py-2 text-xs font-bold text-amber-950 flex flex-wrap items-center gap-2">
              <span>🐝 Pollination Bonus Active (1.5× speed):</span>
              {activePollinationList.map((p) => (
                <span key={p.id} className="px-2 py-0.5 rounded-full bg-white/80 border border-amber-sun/40">
                  {p.emoji} {p.name}
                </span>
              ))}
            </div>
          )}

          <WindowboxGrid
            player={localPlayer}
            elapsedSec={game.elapsedSec}
            sunState={sunState}
            isCloudy={cloudy}
            pollinatedPlants={pollinatedPlants}
            onMovePot={handleMovePot}
            onPlantSeed={handlePlantSeed}
            onWaterPot={handleWaterPot}
            onSwatAphid={handleSwatAphid}
            onUseLadybug={handleUseLadybug}
            onUseFertilizer={handleUseFertilizer}
            onHarvestPot={handleHarvestPot}
            onQuickBuySeed={() => setSidebarTab('shop')}
          />

          <p className="text-[11px] font-medium text-espresso/55 text-center">
            Tip: Drag pots between windows or click <strong>E / S / W / N</strong> on any pot to follow the sun.
          </p>
        </div>

        <MarketSidebar
          activeTab={sidebarTab}
          onTabChange={setSidebarTab}
          player={localPlayer}
          players={game.players}
          shop={game.shop}
          feed={game.feed}
          elapsedSec={game.elapsedSec}
          sabotageEnabled={game.sabotageEnabled}
          pollinatedPlants={pollinatedPlants}
          showRivalsTab={!isWideLayout}
          onBuyShopItem={handleBuyShopItem}
          onCastCloudyDay={handleCastCloudyDay}
        />
      </main>

      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 pointer-events-none">
          <div
            className={`px-4 py-2.5 rounded-2xl shadow-lg text-xs sm:text-sm font-extrabold border ${
              toast.tone === 'error'
                ? 'bg-terracotta text-white border-terracotta-dark'
                : toast.tone === 'gold'
                  ? 'bg-amber-sun text-espresso border-amber-600'
                  : 'bg-forest text-white border-forest-light'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />

      {game.status === 'finished' && (
        <ResultsModal
          standings={game.standings}
          localPlayerId={game.localPlayerId}
          onPlayAgain={game.mode === 'local' && lastLocalConfig ? () => handleStartLocal(lastLocalConfig) : null}
          onBackToLobby={handleLeaveMatch}
        />
      )}
    </div>
  );
}
