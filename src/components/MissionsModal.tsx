import React, { useState } from 'react';
import { Compass, Flag, MapPin, Navigation, Play, X } from 'lucide-react';
import type { DelhiLifeEngine } from '../game/engine';
import type { HudSnapshot } from '../game/types';
import { LANDMARKS, MISSIONS, ROAD_SEGMENTS, WORLD_HALF_SIZE } from '../game/worldData';

interface MissionsModalProps {
  engine: DelhiLifeEngine | null;
  hud: HudSnapshot;
  onClose: () => void;
}

export const MissionsModal: React.FC<MissionsModalProps> = ({ engine, hud, onClose }) => {
  const [tab, setTab] = useState<'missions' | 'map'>('missions');

  const mapSize = 320;
  const scale = mapSize / (WORLD_HALF_SIZE * 2);
  const toPt = (x: number, z: number) => ({
    mx: (x + WORLD_HALF_SIZE) * scale,
    my: (z + WORLD_HALF_SIZE) * scale,
  });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0d0a08]/80">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl bg-[#181411] border border-[#f5e2c3]/20 text-[#f7f1e7] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f5e2c3]/12">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight">Delhi City Guide</h2>
            <p className="text-xs text-[#d6c9b8]/75 mt-0.5 font-mono-num">
              Balance ₹{hud.rupees.toLocaleString()} · {hud.missionsCompleted} Missions Completed · {hud.currentDistrict}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#241f1a]">
              <button
                type="button"
                onClick={() => setTab('missions')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'missions' ? 'bg-amber-500 text-[#14110f]' : 'text-[#d6c9b8] hover:text-white'
                }`}
              >
                Missions
              </button>
              <button
                type="button"
                onClick={() => setTab('map')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'map' ? 'bg-amber-500 text-[#14110f]' : 'text-[#d6c9b8] hover:text-white'
                }`}
              >
                Delhi Map & Fast Travel
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Resume game"
              className="p-2 rounded-lg text-[#d6c9b8] hover:text-white hover:bg-[#2a241e] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {tab === 'missions' ? (
            <div className="space-y-3">
              {hud.activeMission && (
                <div className="flex items-center justify-between gap-4 p-4 rounded-lg bg-[#261e14] border border-amber-500/40 mb-4">
                  <div>
                    <div className="text-xs font-semibold text-amber-400">Active Mission</div>
                    <div className="font-display font-bold text-base mt-0.5">{hud.activeMission.mission.title}</div>
                    <div className="text-xs text-[#e7dccb]/80 font-mono-num mt-0.5">
                      {hud.activeMission.stage === 'pickup' ? 'Go to Pickup' : 'Reach Destination'} ·{' '}
                      {hud.activeMission.distanceToTarget}m away · {Math.ceil(hud.activeMission.timeRemaining)}s left
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => engine?.cancelMission()}
                    className="px-3.5 py-2 rounded-lg bg-[#3a261f] hover:bg-[#4d2f25] text-xs font-semibold text-red-200 whitespace-nowrap cursor-pointer"
                  >
                    Cancel Mission
                  </button>
                </div>
              )}

              {MISSIONS.map((m) => {
                const isActive = hud.activeMission?.mission.id === m.id;
                return (
                  <div
                    key={m.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg bg-[#201b17] border border-[#f5e2c3]/10"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#d6c9b8]/75 font-mono-num">
                        <span>Reward ₹{m.reward}</span>
                        <span>·</span>
                        <span>{m.timeLimit}s Limit</span>
                        <span>·</span>
                        <span className="capitalize">Best in {m.recommendedVehicle}</span>
                      </div>
                      <h3 className="font-display font-bold text-base text-[#faf5ec] mt-1">{m.title}</h3>
                      <p className="text-xs text-[#d6c9b8]/80 mt-0.5">{m.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        engine?.startMission(m.id);
                        onClose();
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-500 hover:bg-amber-400 text-[#14110f]'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{isActive ? 'Restart' : 'Start Mission'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {/* Interactive Delhi Map Canvas */}
              <div className="flex flex-col items-center">
                <svg
                  width={mapSize}
                  height={mapSize}
                  viewBox={`0 0 ${mapSize} ${mapSize}`}
                  className="rounded-xl border border-[#f5e2c3]/20 bg-[#14110f] max-w-full h-auto"
                >
                  <rect x={0} y={0} width={mapSize} height={mapSize} fill="#14110f" />
                  <rect x={mapSize - 22} y={0} width={22} height={mapSize} fill="#1d3b4d" opacity={0.75} />
                  {ROAD_SEGMENTS.map((seg, i) => {
                    const p1 = toPt(seg.x1, seg.z1);
                    const p2 = toPt(seg.x2, seg.z2);
                    return (
                      <line
                        key={i}
                        x1={p1.mx}
                        y1={p1.my}
                        x2={p2.mx}
                        y2={p2.my}
                        stroke="#3e3832"
                        strokeWidth={Math.max(4, seg.width * scale)}
                        strokeLinecap="round"
                      />
                    );
                  })}
                  {/* Metro Blue Line */}
                  {(() => {
                    const m1 = toPt(-182, -260);
                    const m2 = toPt(-182, 260);
                    return (
                      <line
                        x1={m1.mx}
                        y1={m1.my}
                        x2={m2.mx}
                        y2={m2.my}
                        stroke="#3b82f6"
                        strokeWidth={2.5}
                        strokeDasharray="5 4"
                      />
                    );
                  })()}
                  {/* Landmarks */}
                  {LANDMARKS.map((lm) => {
                    const pt = toPt(lm.x, lm.z);
                    return (
                      <g
                        key={lm.id}
                        className="cursor-pointer"
                        onClick={() => {
                          engine?.setGpsLandmark(lm.id);
                          onClose();
                        }}
                      >
                        <circle cx={pt.mx} cy={pt.my} r={6.5} fill={lm.accentColor} stroke="#14110f" strokeWidth={2} />
                        <text
                          x={pt.mx}
                          y={pt.my - 10}
                          textAnchor="middle"
                          fill="#f7f1e7"
                          fontSize="9.5"
                          fontWeight="600"
                        >
                          {lm.shortName}
                        </text>
                      </g>
                    );
                  })}
                  {/* Player Position */}
                  {(() => {
                    const pp = toPt(hud.playerX, hud.playerZ);
                    return <circle cx={pp.mx} cy={pp.my} r={5} fill="#fbbf24" stroke="#ffffff" strokeWidth={2} />;
                  })()}
                </svg>
                <p className="text-[11px] text-[#d6c9b8]/70 mt-2">
                  Click any landmark pin on the map to set a 3D GPS waypoint.
                </p>
              </div>

              {/* Landmarks Directory with GPS & Fast Travel */}
              <div className="space-y-2.5">
                {LANDMARKS.map((lm) => (
                  <div
                    key={lm.id}
                    className="p-3 rounded-lg bg-[#201b17] border border-[#f5e2c3]/10 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: lm.accentColor }}
                        />
                        <span className="font-display font-bold text-sm truncate">{lm.name}</span>
                        <span className="text-[11px] text-[#d6c9b8]/65 truncate">· {lm.hindiTag}</span>
                      </div>
                      <p className="text-[11px] text-[#d6c9b8]/75 mt-0.5 line-clamp-1">{lm.description}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          engine?.setGpsLandmark(lm.id);
                          onClose();
                        }}
                        title="Set GPS Route"
                        className="px-2.5 py-1.5 rounded-md bg-[#2d2620] hover:bg-[#3a3129] text-[11px] font-semibold text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Navigation className="w-3 h-3" />
                        <span>GPS</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          engine?.teleportToLandmark(lm.id);
                          onClose();
                        }}
                        title="Fast Travel"
                        className="px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-[11px] font-bold text-[#14110f] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>Go</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-[#f5e2c3]/12 bg-[#14110f]">
          <span className="text-xs text-[#d6c9b8]/75 inline-flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-amber-400" />
            <span>Press Esc anytime to pause or open Delhi City Guide</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#14110f] font-bold text-xs cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Resume Game</span>
          </button>
        </div>
      </div>
    </div>
  );
};
