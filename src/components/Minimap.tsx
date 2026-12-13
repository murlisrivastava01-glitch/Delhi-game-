import React from 'react';
import type { HudSnapshot } from '../game/types';
import { LANDMARKS, ROAD_SEGMENTS, WORLD_HALF_SIZE } from '../game/worldData';

interface MinimapProps {
  hud: HudSnapshot;
  onOpenMap: () => void;
}

const SIZE = 148;
const SCALE = SIZE / (WORLD_HALF_SIZE * 2);

function toMap(x: number, z: number): { mx: number; my: number } {
  return {
    mx: (x + WORLD_HALF_SIZE) * SCALE,
    my: (z + WORLD_HALF_SIZE) * SCALE,
  };
}

export const Minimap: React.FC<MinimapProps> = ({ hud, onOpenMap }) => {
  const playerPt = toMap(hud.playerX, hud.playerZ);
  const metroPt = toMap(hud.metroPos.x, hud.metroPos.z);
  const gpsPt = hud.gpsTarget ? toMap(hud.gpsTarget.x, hud.gpsTarget.z) : null;
  const headingDeg = (-hud.playerHeading * 180) / Math.PI + 180;

  return (
    <button
      type="button"
      onClick={onOpenMap}
      title="Open Delhi Map & Missions"
      className="pointer-events-auto group relative block rounded-xl overflow-hidden border border-[#f5e2c3]/20 bg-[#14110f]/90 shadow-lg focus-visible:outline-2 focus-visible:outline-amber-400 transition-transform duration-150 hover:scale-[1.02]"
      style={{ width: SIZE, height: SIZE }}
    >
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="block">
        {/* City Base */}
        <rect x={0} y={0} width={SIZE} height={SIZE} fill="#181512" />

        {/* Yamuna River Strip on East Edge */}
        <rect x={SIZE - 10} y={0} width={10} height={SIZE} fill="#1d3b4d" opacity={0.8} />

        {/* Delhi Arterial Roads */}
        {ROAD_SEGMENTS.map((seg, i) => {
          const p1 = toMap(seg.x1, seg.z1);
          const p2 = toMap(seg.x2, seg.z2);
          return (
            <line
              key={i}
              x1={p1.mx}
              y1={p1.my}
              x2={p2.mx}
              y2={p2.my}
              stroke="#3b3630"
              strokeWidth={Math.max(2.5, seg.width * SCALE)}
              strokeLinecap="round"
            />
          );
        })}

        {/* India Gate & Connaught Place Roundabouts */}
        {(() => {
          const ig = toMap(0, 0);
          const cp = toMap(0, -165);
          return (
            <>
              <circle cx={ig.mx} cy={ig.my} r={43 * SCALE} fill="none" stroke="#4b453d" strokeWidth={2.5} />
              <circle cx={cp.mx} cy={cp.my} r={39 * SCALE} fill="none" stroke="#4b453d" strokeWidth={2.5} />
            </>
          );
        })()}

        {/* Elevated Delhi Metro Blue Line */}
        {(() => {
          const m1 = toMap(-182, -260);
          const m2 = toMap(-182, 260);
          return (
            <line
              x1={m1.mx}
              y1={m1.my}
              x2={m2.mx}
              y2={m2.my}
              stroke="#2563eb"
              strokeWidth={1.6}
              strokeDasharray="3 2"
            />
          );
        })()}

        {/* Active Metro Train */}
        <rect x={metroPt.mx - 1.5} y={metroPt.my - 4} width={3} height={8} rx={1} fill="#60a5fa" />

        {/* GPS Route Line */}
        {gpsPt && (
          <>
            <line
              x1={playerPt.mx}
              y1={playerPt.my}
              x2={gpsPt.mx}
              y2={gpsPt.my}
              stroke="#f59e0b"
              strokeWidth={1.8}
              strokeDasharray="3 2"
            />
            <circle cx={gpsPt.mx} cy={gpsPt.my} r={4.2} fill="#f59e0b" stroke="#14110f" strokeWidth={1.2} />
          </>
        )}

        {/* Landmark Markers */}
        {LANDMARKS.map((lm) => {
          const pt = toMap(lm.x, lm.z);
          return (
            <g key={lm.id}>
              <circle cx={pt.mx} cy={pt.my} r={2.8} fill={lm.accentColor} />
            </g>
          );
        })}

        {/* Nearby Traffic & Parked Vehicle Dots */}
        {hud.minimapVehicles.map((v, i) => {
          const pt = toMap(v.x, v.z);
          return (
            <circle
              key={i}
              cx={pt.mx}
              cy={pt.my}
              r={v.isParked ? 1.5 : 1.1}
              fill={v.isParked ? '#4ade80' : '#94a3b8'}
              opacity={v.isParked ? 0.9 : 0.6}
            />
          );
        })}

        {/* Player Directional Arrow */}
        <g transform={`translate(${playerPt.mx}, ${playerPt.my}) rotate(${headingDeg})`}>
          <polygon points="0,-6 4.4,4.5 0,2.2 -4.4,4.5" fill="#fbbf24" stroke="#120f0d" strokeWidth={1} />
        </g>
      </svg>

      {/* Bottom Compass / Map Label */}
      <div className="absolute bottom-1 left-1.5 right-1.5 flex items-center justify-between text-[10px] font-medium text-[#e7dccb]/90 pointer-events-none">
        <span className="truncate max-w-[96px]">{hud.currentDistrict}</span>
        <span className="text-amber-400 font-semibold">MAP</span>
      </div>
      <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-mono-num font-bold text-[#e7dccb]/65 pointer-events-none">
        N
      </span>
    </button>
  );
};
