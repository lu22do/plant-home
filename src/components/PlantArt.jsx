export function PlantArt({
  plantType,
  growth = 0,
  wilted = false,
  aphids = 0,
  hasLadybug = false,
  hasFertilizer = false,
  size = 112,
  onSwatAphid,
}) {
  const stage = !plantType
    ? 0
    : growth >= 100
      ? 4
      : growth >= 65
        ? 3
        : growth >= 30
          ? 2
          : 1;

  const plantClass = wilted
    ? 'grayscale-[55%] opacity-75 transition-all duration-300'
    : stage === 4
      ? 'animate-harvest transition-all duration-300'
      : 'transition-all duration-300';

  return (
    <div className="relative inline-flex items-center justify-center select-none" style={{ width: size, height: size }}>
      <svg
        viewBox="0 0 120 120"
        width={size}
        height={size}
        className={plantClass}
        aria-label={plantType ? `${plantType} stage ${stage}` : 'Empty pot'}
      >
        {/* Fertilizer shimmer aura */}
        {hasFertilizer && plantType && (
          <ellipse cx="60" cy="60" rx="44" ry="38" fill="rgba(244, 185, 66, 0.18)" />
        )}

        {/* Plant graphics */}
        {plantType === 'succulent' && <SucculentStage stage={stage} wilted={wilted} />}
        {plantType === 'sunflower' && <SunflowerStage stage={stage} wilted={wilted} />}
        {plantType === 'zanzibar_gem' && <ZanzibarGemStage stage={stage} wilted={wilted} />}
        {plantType === 'ghost_orchid' && <GhostOrchidStage stage={stage} wilted={wilted} />}

        {/* Empty pot soft shadow */}
        <ellipse cx="60" cy="108" rx="30" ry="5" fill="rgba(35,31,32,0.12)" />

        {/* Terracotta Pot */}
        <path
          d="M34 78 L86 78 L79 106 Q78 109 74 109 L46 109 Q42 109 41 106 Z"
          fill="#C86D51"
          stroke="#9E4E36"
          strokeWidth="2"
        />
        <rect
          x="29"
          y="69"
          width="62"
          height="11"
          rx="4"
          fill="#D97E61"
          stroke="#9E4E36"
          strokeWidth="2"
        />
        {/* Soil rim */}
        <ellipse cx="60" cy="70" rx="26" ry="4" fill={wilted ? '#7A685A' : '#4E3422'} />
        {/* Pot highlight */}
        <path d="M40 83 L43 103" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />

        {/* Sparkles when ready to harvest */}
        {stage === 4 && (
          <g className="animate-sparkle">
            <circle cx="26" cy="28" r="2.5" fill="#F4B942" />
            <circle cx="94" cy="24" r="3" fill="#F4B942" />
            <circle cx="88" cy="48" r="2" fill="#FFF2B2" />
            <circle cx="30" cy="50" r="2" fill="#FFF2B2" />
          </g>
        )}
      </svg>

      {/* Interactive Aphid overlay */}
      {aphids > 0 && (
        <div className="absolute inset-0 pointer-events-none">
          {Array.from({ length: Math.min(aphids, 5) }).map((_, idx) => {
            const positions = [
              { top: '26%', left: '28%' },
              { top: '34%', left: '62%' },
              { top: '50%', left: '42%' },
              { top: '20%', left: '48%' },
              { top: '44%', left: '24%' },
            ];
            const pos = positions[idx % positions.length];
            return (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onSwatAphid) onSwatAphid();
                }}
                title="Click to swat aphid!"
                style={{ top: pos.top, left: pos.left }}
                className="pointer-events-auto animate-aphid absolute w-6 h-6 -ml-3 -mt-3 rounded-full bg-lime-900/90 border border-lime-300 shadow flex items-center justify-center text-[11px] hover:scale-125 active:scale-90 transition cursor-pointer"
              >
                🐛
              </button>
            );
          })}
        </div>
      )}

      {/* Ladybug guardian badge */}
      {hasLadybug && (
        <span
          title="Protected by Ladybug"
          className="absolute bottom-2 right-1 text-base drop-shadow-sm animate-bounce"
          style={{ animationDuration: '2.8s' }}
        >
          🐞
        </span>
      )}
    </div>
  );
}

function SucculentStage({ stage, wilted }) {
  const leafDark = wilted ? '#7A8C78' : '#3C7A5B';
  const leafMid = wilted ? '#94A690' : '#58A179';
  const leafLight = wilted ? '#B2BFAD' : '#85C49E';

  if (stage === 1) {
    return (
      <g>
        <ellipse cx="53" cy="65" rx="7" ry="4" transform="rotate(-24 53 65)" fill={leafMid} stroke={leafDark} strokeWidth="1.5" />
        <ellipse cx="67" cy="65" rx="7" ry="4" transform="rotate(24 67 65)" fill={leafMid} stroke={leafDark} strokeWidth="1.5" />
        <ellipse cx="60" cy="61" rx="4" ry="6" fill={leafLight} stroke={leafDark} strokeWidth="1.2" />
      </g>
    );
  }

  return (
    <g transform={wilted ? 'translate(0,4)' : undefined}>
      {/* Outer rosette leaves */}
      <ellipse cx="42" cy="64" rx="15" ry="7" transform="rotate(-18 42 64)" fill={leafDark} />
      <ellipse cx="78" cy="64" rx="15" ry="7" transform="rotate(18 78 64)" fill={leafDark} />
      {stage >= 2 && (
        <>
          <ellipse cx="47" cy="56" rx="13" ry="7" transform="rotate(-38 47 56)" fill={leafMid} stroke={leafDark} strokeWidth="1.4" />
          <ellipse cx="73" cy="56" rx="13" ry="7" transform="rotate(38 73 56)" fill={leafMid} stroke={leafDark} strokeWidth="1.4" />
          <ellipse cx="60" cy="60" rx="9" ry="12" fill={leafLight} stroke={leafDark} strokeWidth="1.4" />
        </>
      )}
      {stage >= 3 && (
        <>
          <ellipse cx="51" cy="48" rx="9" ry="11" transform="rotate(-22 51 48)" fill={leafLight} stroke={leafDark} strokeWidth="1.2" />
          <ellipse cx="69" cy="48" rx="9" ry="11" transform="rotate(22 69 48)" fill={leafLight} stroke={leafDark} strokeWidth="1.2" />
          <circle cx="60" cy="42" r="6" fill={leafLight} stroke={leafDark} strokeWidth="1.2" />
        </>
      )}
      {stage === 4 && (
        <g>
          <path d="M60 40 Q60 28 60 24" stroke="#E07A8B" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="60" cy="21" r="6" fill="#F29CB0" stroke="#C55D77" strokeWidth="1.5" />
          <circle cx="54" cy="24" r="4" fill="#F7C2CF" />
          <circle cx="66" cy="24" r="4" fill="#F7C2CF" />
          <circle cx="60" cy="21" r="2.5" fill="#F4B942" />
        </g>
      )}
    </g>
  );
}

function SunflowerStage({ stage, wilted }) {
  const stem = wilted ? '#7A8059' : '#3E7A48';
  const leaf = wilted ? '#949973' : '#5EA462';

  if (stage === 1) {
    return (
      <g>
        <path d="M60 70 Q58 58 60 52" stroke={stem} strokeWidth="3.5" strokeLinecap="round" fill="none" />
        <ellipse cx="53" cy="54" rx="7" ry="4" transform="rotate(-22 53 54)" fill={leaf} />
        <ellipse cx="67" cy="54" rx="7" ry="4" transform="rotate(22 67 54)" fill={leaf} />
      </g>
    );
  }

  return (
    <g transform={wilted ? 'rotate(10 60 70)' : undefined}>
      <path d={stage >= 3 ? 'M60 70 Q57 48 60 28' : 'M60 70 Q58 54 60 40'} stroke={stem} strokeWidth="4.5" strokeLinecap="round" fill="none" />
      <ellipse cx="48" cy="56" rx="11" ry="5.5" transform="rotate(-24 48 56)" fill={leaf} stroke={stem} strokeWidth="1.3" />
      <ellipse cx="72" cy="52" rx="11" ry="5.5" transform="rotate(22 72 52)" fill={leaf} stroke={stem} strokeWidth="1.3" />

      {stage === 2 && (
        <ellipse cx="60" cy="36" rx="7" ry="9" fill="#5EA462" stroke={stem} strokeWidth="1.5" />
      )}
      {stage === 3 && (
        <g>
          <circle cx="60" cy="27" r="10" fill="#70A85B" stroke={stem} strokeWidth="1.6" />
          <circle cx="60" cy="27" r="5" fill="#F4B942" />
        </g>
      )}
      {stage === 4 && (
        <g transform="translate(60, 26)">
          {Array.from({ length: 12 }).map((_, i) => (
            <ellipse
              key={i}
              cx="0"
              cy="-16"
              rx="4.5"
              ry="9"
              transform={`rotate(${i * 30})`}
              fill={i % 2 === 0 ? '#F4B942' : '#FFD35C'}
              stroke="#C98B1B"
              strokeWidth="1"
            />
          ))}
          <circle cx="0" cy="0" r="10.5" fill="#5E3A24" stroke="#3E2516" strokeWidth="1.5" />
          <circle cx="-3" cy="-2" r="1.4" fill="#8A5A3A" />
          <circle cx="3" cy="-3" r="1.4" fill="#8A5A3A" />
          <circle cx="1" cy="3" r="1.4" fill="#8A5A3A" />
          <circle cx="-4" cy="3" r="1.2" fill="#8A5A3A" />
        </g>
      )}
    </g>
  );
}

function ZanzibarGemStage({ stage, wilted }) {
  const stem = wilted ? '#6C7D6B' : '#24523A';
  const leafDark = wilted ? '#7A8A76' : '#1E563B';
  const leafMid = wilted ? '#8E9E89' : '#2F7D57';
  const leafGloss = wilted ? '#AAB5A6' : '#5FB586';

  const renderFrond = (x0, y0, cx, cy, x1, y1, leafletCount, leafScale = 1) => {
    const pairs = Array.from({ length: leafletCount }).map((_, idx) => {
      const t = (idx + 1) / (leafletCount + 0.8);
      const inv = 1 - t;
      const bx = inv * inv * x0 + 2 * inv * t * cx + t * t * x1;
      const by = inv * inv * y0 + 2 * inv * t * cy + t * t * y1;
      const dx = 2 * inv * (cx - x0) + 2 * t * (x1 - cx);
      const dy = 2 * inv * (cy - y0) + 2 * t * (y1 - cy);
      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const rx = 6.2 * leafScale;
      const ry = 3.1 * leafScale;
      return (
        <g key={idx} transform={`translate(${bx.toFixed(1)}, ${by.toFixed(1)}) rotate(${angleDeg.toFixed(1)})`}>
          <ellipse cx="0" cy={(-ry * 1.15).toFixed(1)} rx={rx} ry={ry} transform="rotate(-28)" fill={idx % 2 === 0 ? leafDark : leafMid} />
          <ellipse cx="0" cy={(ry * 1.15).toFixed(1)} rx={rx} ry={ry} transform="rotate(28)" fill={leafMid} />
          {stage >= 4 && (
            <ellipse cx="1.2" cy={(-ry * 1.25).toFixed(1)} rx={rx * 0.42} ry={ry * 0.25} transform="rotate(-28)" fill={leafGloss} opacity="0.7" />
          )}
        </g>
      );
    });

    return (
      <g>
        <path d={`M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`} stroke={stem} strokeWidth={stage >= 3 ? 2.8 : 2.3} fill="none" strokeLinecap="round" />
        {pairs}
        <ellipse cx={x1} cy={y1} rx={3.6 * leafScale} ry={2.4 * leafScale} fill={leafGloss} stroke={stem} strokeWidth="0.7" />
      </g>
    );
  };

  if (stage === 1) {
    return <g>{renderFrond(60, 70, 58, 56, 60, 46, 2, 0.78)}</g>;
  }

  return (
    <g transform={wilted ? 'translate(0,4) rotate(5 60 70)' : undefined}>
      {renderFrond(58, 70, 46, 52, 39, 32, stage >= 3 ? 4 : 3, stage >= 3 ? 0.95 : 0.85)}
      {renderFrond(62, 70, 72, 50, 78, 30, stage >= 3 ? 4 : 3, stage >= 3 ? 0.95 : 0.85)}
      {stage >= 3 && renderFrond(60, 70, 59, 44, 60, 20, 4, 1.02)}
      {stage === 4 && (
        <>
          {renderFrond(56, 70, 40, 58, 28, 44, 3, 0.82)}
          {renderFrond(64, 70, 80, 58, 92, 43, 3, 0.82)}
          {/* Subtle golden-cream spathe bloom at the base */}
          <g transform="translate(60, 62)">
            <ellipse cx="0" cy="-3" rx="4.5" ry="7.5" fill="#EDE4C7" stroke="#9C8F66" strokeWidth="1" />
            <ellipse cx="0" cy="-3" rx="2" ry="5.5" fill="#D9B959" />
          </g>
        </>
      )}
    </g>
  );
}

function GhostOrchidStage({ stage, wilted }) {
  const stem = wilted ? '#7A7980' : '#4C7A68';
  const petal = wilted ? '#D8D4DF' : '#FFFFFF';
  const aura = wilted ? '#9E96A8' : '#A996D6';

  if (stage === 1) {
    return (
      <g>
        <path d="M60 70 Q54 62 50 58" stroke={stem} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M60 70 Q66 60 72 56" stroke={stem} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <circle cx="59" cy="54" r="3" fill={aura} />
      </g>
    );
  }

  return (
    <g transform={wilted ? 'rotate(-8 60 70)' : undefined}>
      {/* Delicate roots & arching stems */}
      <path d="M60 70 Q42 58 46 38" stroke={stem} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M60 70 Q76 56 72 34" stroke={stem} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M54 70 Q48 64 38 66" stroke="#7E9C8E" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M66 70 Q72 64 82 65" stroke="#7E9C8E" strokeWidth="2" fill="none" strokeLinecap="round" />

      {stage === 2 && (
        <>
          <circle cx="46" cy="37" r="4.5" fill={aura} opacity="0.85" />
          <circle cx="72" cy="33" r="4" fill={aura} opacity="0.7" />
        </>
      )}

      {stage >= 3 && (
        <g transform="translate(46, 34)">
          <path d="M0 0 Q-10 -8 -4 -14 Q0 -8 0 0" fill={petal} stroke={aura} strokeWidth="1.2" />
          <path d="M0 0 Q10 -8 4 -14 Q0 -8 0 0" fill={petal} stroke={aura} strokeWidth="1.2" />
          <path d="M0 0 Q-12 6 -8 14 Q-2 6 0 0" fill={petal} stroke={aura} strokeWidth="1.2" />
          <path d="M0 0 Q12 6 8 14 Q2 6 0 0" fill={petal} stroke={aura} strokeWidth="1.2" />
          <circle cx="0" cy="0" r="3" fill={stage === 4 ? '#7D6FA3' : aura} />
        </g>
      )}

      {stage === 4 && (
        <>
          <g transform="translate(72, 28) scale(1.15)">
            <ellipse cx="0" cy="0" rx="14" ry="12" fill="rgba(169,150,214,0.22)" />
            <path d="M0 0 Q-11 -9 -4 -15 Q1 -8 0 0" fill={petal} stroke={aura} strokeWidth="1.2" />
            <path d="M0 0 Q11 -9 4 -15 Q-1 -8 0 0" fill={petal} stroke={aura} strokeWidth="1.2" />
            <path d="M0 0 Q-13 5 -9 15 Q-2 6 0 0" fill={petal} stroke={aura} strokeWidth="1.2" />
            <path d="M0 0 Q13 5 9 15 Q2 6 0 0" fill={petal} stroke={aura} strokeWidth="1.2" />
            <circle cx="0" cy="0" r="3.4" fill="#F4B942" />
          </g>
        </>
      )}
    </g>
  );
}
