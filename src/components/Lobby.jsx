import { useState } from 'react';
import { AVATAR_COLORS, DURATION_PRESETS, formatGrowDuration, PLANTS, PLANT_ORDER } from '../game/constants.js';
import { isFirebaseConfigured } from '../firebase.js';

export function Lobby({
  playerName,
  onPlayerNameChange,
  avatarColor,
  onAvatarColorChange,
  onStartLocal,
  onCreateOnline,
  onJoinOnline,
  waitingRoom,
  localPlayerId,
  onAddOnlineBot,
  onStartOnline,
  onLeaveWaitingRoom,
  error,
  busy,
  onOpenRules,
}) {
  const [modeTab, setModeTab] = useState('solo');
  const [botCount, setBotCount] = useState(2);
  const [durationPreset, setDurationPreset] = useState('quick');
  const [sabotageEnabled, setSabotageEnabled] = useState(true);
  const [roomCodeInput, setRoomCodeInput] = useState('');

  // Waiting room state for Firebase multiplayer
  if (waitingRoom) {
    const isHost = waitingRoom.hostId === localPlayerId;
    const playerList = Object.values(waitingRoom.players || {});
    const canStart = playerList.length >= 2;

    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-xl rounded-3xl bg-white/92 border border-soil/15 shadow-xl p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-1">
            <div className="text-4xl">🪴</div>
            <h1 className="text-2xl font-extrabold text-forest">Waiting Room</h1>
            <p className="text-sm text-espresso/65">Share this code with up to 3 friends to join!</p>
            <div className="inline-flex items-center gap-2 mt-3 px-5 py-2.5 rounded-2xl bg-amber-sun/20 border-2 border-amber-sun/60 font-mono text-3xl font-extrabold tracking-widest text-espresso">
              {waitingRoom.roomCode}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-espresso/55">
              <span>Gardeners ({playerList.length}/4)</span>
              <span>
                {DURATION_PRESETS[waitingRoom.durationPreset]?.shortLabel || '15 Min'} ·{' '}
                {waitingRoom.sabotageEnabled ? '☁️ Sabotage ON' : 'Cozy Mode'}
              </span>
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {playerList.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl bg-linen border border-soil/12 px-3.5 py-2.5 flex items-center gap-2.5"
                >
                  <span
                    className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: p.avatarColor }}
                  />
                  <span className="font-bold text-sm truncate">{p.name}</span>
                  {p.id === waitingRoom.hostId && (
                    <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-sun/30 text-amber-950">
                      Host
                    </span>
                  )}
                  {p.isBot && (
                    <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-forest/10 text-forest">
                      AI
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-2xl bg-terracotta/12 border border-terracotta/30 px-3.5 py-2.5 text-xs font-bold text-terracotta-dark">
              {error}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            {isHost ? (
              <>
                {playerList.length < 4 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onAddOnlineBot}
                    className="rounded-2xl bg-cream border border-soil/15 text-espresso font-bold px-4 py-3 hover:bg-soil/10 transition cursor-pointer"
                  >
                    + Add AI Rival
                  </button>
                )}
                <button
                  type="button"
                  disabled={!canStart || busy}
                  onClick={onStartOnline}
                  className={`flex-1 rounded-2xl font-extrabold py-3 transition ${
                    canStart && !busy
                      ? 'bg-forest text-white hover:bg-forest-light cursor-pointer'
                      : 'bg-stone-200 text-stone-500 cursor-not-allowed'
                  }`}
                >
                  {canStart ? 'Start Windowbox Wars!' : 'Need 2+ Players'}
                </button>
              </>
            ) : (
              <div className="flex-1 rounded-2xl bg-cream text-center py-3 text-sm font-bold text-espresso/70">
                Waiting for the host to start the match…
              </div>
            )}
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={onLeaveWaitingRoom}
              className="text-xs font-bold text-espresso/55 hover:text-terracotta-dark cursor-pointer"
            >
              Leave Room
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl grid lg:grid-cols-[1.05fr_0.95fr] gap-5 items-stretch">
        {/* Left: Sunlit Welcome Hero */}
        <div className="rounded-3xl bg-gradient-to-br from-forest via-forest to-[#244A37] text-linen p-7 sm:p-8 flex flex-col justify-between shadow-xl relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-amber-sun/20 blur-2xl pointer-events-none" />
          <div className="absolute -left-10 bottom-0 w-44 h-44 rounded-full bg-sage/20 blur-2xl pointer-events-none" />

          <div className="relative space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/12 border border-white/15 px-3 py-1 text-xs font-bold">
              <span>🏠</span>
              <span>Plant Home · Multiplayer Resource Race</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
              Windowbox<br />
              <span className="text-amber-sun">Wars</span>
            </h1>

            <p className="text-sm sm:text-base text-linen/85 leading-relaxed max-w-md">
              Shift your pots across East, South, West, and North windows as the sun moves.
              Keep plants hydrated, swat aphids, trade seeds, and out-bloom your rivals!
            </p>
          </div>

          {/* Plant Tier Preview */}
          <div className="relative mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {PLANT_ORDER.map((id) => {
              const p = PLANTS[id];
              return (
                <div key={id} className="rounded-2xl bg-white/10 border border-white/15 p-3 text-center">
                  <div className="text-2xl mb-1">{p.emoji}</div>
                  <div className="text-xs font-extrabold">{p.name}</div>
                  <div className="text-[11px] text-amber-sun font-bold">{p.points} pts</div>
                  <div className="text-[10px] text-linen/70">{formatGrowDuration(p.growTimeSec)}</div>
                </div>
              );
            })}
          </div>

          <div className="relative mt-5 flex items-center justify-between text-xs text-linen/75">
            <span>2–4 Players · Starting Kit: 3 pots & 50c</span>
            <button
              type="button"
              onClick={onOpenRules}
              className="underline font-bold text-amber-sun hover:text-amber-200 cursor-pointer"
            >
              Read full rules
            </button>
          </div>
        </div>

        {/* Right: Play Setup Card */}
        <div className="rounded-3xl bg-white/94 border border-soil/15 shadow-xl p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            {/* Player identity */}
            <div className="space-y-2">
              <label className="block text-xs font-extrabold uppercase tracking-wider text-espresso/60">
                Your Gardener Name
              </label>
              <input
                type="text"
                maxLength={18}
                value={playerName}
                onChange={(e) => onPlayerNameChange(e.target.value)}
                placeholder="e.g. Ludo"
                className="w-full rounded-2xl border border-soil/18 bg-linen/70 px-4 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-forest/40"
              />
              <div className="flex items-center gap-2 pt-1">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onAvatarColorChange(c.hex)}
                    title={c.label}
                    className={`w-7 h-7 rounded-full border-2 transition cursor-pointer ${
                      avatarColor === c.hex
                        ? 'border-espresso scale-110 ring-2 ring-amber-sun/60'
                        : 'border-white shadow-xs hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-cream border border-soil/10">
              <button
                type="button"
                onClick={() => setModeTab('solo')}
                className={`rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                  modeTab === 'solo' ? 'bg-white text-forest shadow-xs' : 'text-espresso/65'
                }`}
              >
                🤖 Play vs AI Rivals
              </button>
              <button
                type="button"
                onClick={() => setModeTab('online')}
                className={`rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                  modeTab === 'online' ? 'bg-white text-forest shadow-xs' : 'text-espresso/65'
                }`}
              >
                🌐 Online (Firebase)
              </button>
            </div>

            {/* Match Settings */}
            <div className="space-y-3">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-espresso/60 mb-1.5">
                  Match Duration
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {Object.values(DURATION_PRESETS).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setDurationPreset(preset.id)}
                      className={`rounded-2xl border p-2.5 text-left transition cursor-pointer ${
                        durationPreset === preset.id
                          ? 'bg-sage/20 border-forest text-forest'
                          : 'bg-linen/60 border-soil/12 text-espresso/75 hover:bg-cream'
                      }`}
                    >
                      <div className="text-xs font-extrabold">{preset.label}</div>
                      <div className="text-[10px] opacity-75">{preset.description}</div>
                    </button>
                  ))}
                </div>
              </div>

              {modeTab === 'solo' && (
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-espresso/60 mb-1.5">
                    AI Opponents
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[1, 2, 3].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setBotCount(n)}
                        className={`rounded-xl border py-2 text-xs font-extrabold transition cursor-pointer ${
                          botCount === n
                            ? 'bg-forest text-white border-forest'
                            : 'bg-linen/60 border-soil/12 text-espresso/75 hover:bg-cream'
                        }`}
                      >
                        {n} {n === 1 ? 'Bot' : 'Bots'} ({n + 1}P)
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label className="flex items-center justify-between rounded-2xl border border-soil/12 bg-linen/60 px-3.5 py-2.5 cursor-pointer">
                <div>
                  <div className="text-xs font-extrabold text-espresso">☁️ Cloudy Day Sabotage</div>
                  <div className="text-[11px] text-espresso/60">
                    Allow optional sun-blocking cards in the Shop
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={sabotageEnabled}
                  onChange={(e) => setSabotageEnabled(e.target.checked)}
                  className="w-4 h-4 accent-forest cursor-pointer"
                />
              </label>
            </div>

            {error && (
              <div className="rounded-2xl bg-terracotta/12 border border-terracotta/30 px-3.5 py-2.5 text-xs font-bold text-terracotta-dark">
                {error}
              </div>
            )}
          </div>

          {/* Primary Action */}
          {modeTab === 'solo' ? (
            <button
              type="button"
              onClick={() =>
                onStartLocal({ botCount, durationPreset, sabotageEnabled })
              }
              className="w-full rounded-2xl bg-terracotta hover:bg-terracotta-dark text-white font-extrabold py-3.5 text-base shadow-md transition active:scale-[0.99] cursor-pointer"
            >
              🌱 Start Match
            </button>
          ) : (
            <div className="space-y-2.5">
              {!isFirebaseConfigured && (
                <div className="rounded-2xl bg-amber-sun/18 border border-amber-sun/45 p-3 text-[11px] text-amber-950 leading-relaxed">
                  <strong>Firebase setup needed:</strong> Copy <code>.env.example</code> to <code>.env</code>, fill in your Firestore config, and restart the dev server to enable online rooms.
                </div>
              )}
              <button
                type="button"
                disabled={!isFirebaseConfigured || busy}
                onClick={() => onCreateOnline({ durationPreset, sabotageEnabled })}
                className={`w-full rounded-2xl font-extrabold py-3 text-sm transition ${
                  isFirebaseConfigured && !busy
                    ? 'bg-forest text-white hover:bg-forest-light cursor-pointer'
                    : 'bg-stone-200 text-stone-500 cursor-not-allowed'
                }`}
              >
                Create Online Room
              </button>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={5}
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder="CODE"
                  className="flex-1 rounded-2xl border border-soil/18 bg-linen/70 px-3 py-2.5 text-sm font-mono font-extrabold tracking-widest text-center uppercase"
                />
                <button
                  type="button"
                  disabled={!isFirebaseConfigured || !roomCodeInput.trim() || busy}
                  onClick={() => onJoinOnline(roomCodeInput)}
                  className={`rounded-2xl px-5 font-extrabold text-sm transition ${
                    isFirebaseConfigured && roomCodeInput.trim() && !busy
                      ? 'bg-terracotta text-white hover:bg-terracotta-dark cursor-pointer'
                      : 'bg-stone-200 text-stone-500 cursor-not-allowed'
                  }`}
                >
                  Join
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
