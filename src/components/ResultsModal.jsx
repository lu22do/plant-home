import { PLANTS } from '../game/constants.js';

export function ResultsModal({ standings, localPlayerId, onPlayAgain, onBackToLobby }) {
  if (!standings || standings.length === 0) return null;
  const winner = standings[0];
  const isWinner = winner.id === localPlayerId;
  const medals = ['🥇', '🥈', '🥉', '🌿'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/55 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-3xl bg-linen border-2 border-amber-sun/60 shadow-2xl p-6 sm:p-7 text-espresso">
        <div className="text-center">
          <div className="text-5xl mb-2">{isWinner ? '🏆' : '🌸'}</div>
          <h2 className="text-3xl font-extrabold tracking-tight text-forest">
            {isWinner ? 'You Won the Windowbox!' : `${winner.name} Wins!`}
          </h2>
          <p className="text-sm text-espresso/70 mt-1">
            Golden Hour harvest complete — all ready plants were automatically tallied.
          </p>
        </div>

        <div className="mt-5 space-y-2.5">
          {standings.map((p, idx) => {
            const isMe = p.id === localPlayerId;
            return (
              <div
                key={p.id}
                className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
                  idx === 0
                    ? 'bg-amber-sun/18 border-amber-sun/60 shadow-sm'
                    : isMe
                      ? 'bg-sage/20 border-forest/30'
                      : 'bg-white/80 border-soil/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-2xl shrink-0">{medals[idx] || '🌱'}</span>
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15"
                    style={{ backgroundColor: p.avatarColor }}
                  />
                  <div className="min-w-0">
                    <div className="font-bold truncate">
                      {p.name}
                      {isMe && <span className="ml-1.5 text-xs font-semibold text-forest">(You)</span>}
                      {p.isBot && <span className="ml-1.5 text-[11px] font-medium text-espresso/50">AI</span>}
                    </div>
                    <div className="text-xs text-espresso/65 flex items-center gap-2 mt-0.5">
                      <span>{PLANTS.succulent.emoji} {p.harvested?.succulent || 0}</span>
                      <span>{PLANTS.sunflower.emoji} {p.harvested?.sunflower || 0}</span>
                      <span>{PLANTS.ghost_orchid.emoji} {p.harvested?.ghost_orchid || 0}</span>
                      <span>· 💰 {p.credits}c</span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xl font-extrabold text-forest">{p.points}</div>
                  <div className="text-[11px] uppercase tracking-wide font-semibold text-espresso/50">
                    Bloom Pts
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          {onPlayAgain && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex-1 rounded-2xl bg-forest text-white font-bold py-3 hover:bg-forest-light transition cursor-pointer"
            >
              Play Again
            </button>
          )}
          <button
            type="button"
            onClick={onBackToLobby}
            className="flex-1 rounded-2xl bg-cream border border-soil/15 text-espresso font-bold py-3 hover:bg-soil/10 transition cursor-pointer"
          >
            Back to Lobby
          </button>
        </div>
      </div>
    </div>
  );
}
