import React, { useState } from 'react';
import {
  Car,
  ChevronDown,
  ChevronUp,
  CloudFog,
  CloudLightning,
  CloudRain,
  Compass,
  Flag,
  Gamepad2,
  Moon,
  Pause,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { DelhiLifeEngine } from '../game/engine';
import type { HudSnapshot, QualityPreset, VehicleKind, WeatherType } from '../game/types';
import { Minimap } from './Minimap';

interface GameHUDProps {
  engine: DelhiLifeEngine | null;
  hud: HudSnapshot;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
  onOpenMissions: () => void;
}

function formatDelhiClock(hourFloat: number): string {
  const totalMins = Math.floor(hourFloat * 60);
  const h24 = Math.floor(totalMins / 60) % 24;
  const mins = totalMins % 60;
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${ampm}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  engine,
  hud,
  showTouchControls,
  onToggleTouchControls,
  onOpenMissions,
}) => {
  const [dockOpen, setDockOpen] = useState(false);

  const weatherOpts: Array<{ id: WeatherType; label: string; icon: React.ReactNode }> = [
    { id: 'clear', label: 'Clear', icon: <Sun className="w-3.5 h-3.5" /> },
    { id: 'haze', label: 'Haze', icon: <CloudFog className="w-3.5 h-3.5" /> },
    { id: 'rain', label: 'Rain', icon: <CloudRain className="w-3.5 h-3.5" /> },
    { id: 'storm', label: 'Storm', icon: <CloudLightning className="w-3.5 h-3.5" /> },
  ];

  const timeOpts: Array<{ hour: number; label: string; icon: React.ReactNode }> = [
    { hour: 6.4, label: 'Dawn', icon: <Sunrise className="w-3.5 h-3.5" /> },
    { hour: 13.0, label: 'Noon', icon: <Sun className="w-3.5 h-3.5" /> },
    { hour: 17.8, label: 'Sunset', icon: <Sunset className="w-3.5 h-3.5" /> },
    { hour: 22.0, label: 'Night', icon: <Moon className="w-3.5 h-3.5" /> },
  ];

  const vehicleOpts: Array<{ kind: VehicleKind; label: string }> = [
    { kind: 'auto', label: 'Auto' },
    { kind: 'bike', label: 'Bike' },
    { kind: 'car', label: 'Car' },
    { kind: 'bus', label: 'DTC Bus' },
  ];

  const qualityOpts: Array<{ id: QualityPreset; label: string }> = [
    { id: 'high', label: 'High' },
    { id: 'balanced', label: 'Med' },
    { id: 'android', label: 'Android' },
  ];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* TOP PERIMETER: Left Minimap + Center Active Mission/GPS + Right Compact Readout */}
      <div className="flex items-start justify-between p-3 sm:p-4 gap-3">
        {/* Top-Left: Live Delhi Minimap */}
        <div className="shrink-0">
          <Minimap hud={hud} onOpenMap={onOpenMissions} />
        </div>

        {/* Top-Center: Active Mission or GPS Objective + Toast Banner */}
        <div className="flex flex-col items-center gap-2 max-w-md mx-auto">
          {hud.activeMission ? (
            <div className="pointer-events-auto px-4 py-2 rounded-lg bg-[#14110f]/90 border border-amber-500/45 text-center shadow-md">
              <div className="text-[11px] font-semibold text-amber-400">
                {hud.activeMission.stage === 'pickup' ? 'Pickup Commuter' : hud.activeMission.mission.title}
              </div>
              <div className="text-xs font-mono-num text-[#f7f1e7] mt-0.5">
                {hud.activeMission.distanceToTarget}m · {Math.ceil(hud.activeMission.timeRemaining)}s · ₹
                {hud.activeMission.mission.reward}
              </div>
            </div>
          ) : hud.gpsTarget ? (
            <div className="pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-lg bg-[#14110f]/90 border border-[#f5e2c3]/20 shadow-md">
              <Compass className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="text-xs text-[#f7f1e7] whitespace-nowrap">
                <span className="font-semibold">{hud.gpsTarget.label}</span>
                <span className="font-mono-num text-amber-300 ml-2">{hud.gpsDistance}m</span>
              </div>
              <button
                type="button"
                onClick={() => engine?.clearGps()}
                className="text-[11px] text-[#d6c9b8]/70 hover:text-white cursor-pointer"
              >
                Clear
              </button>
            </div>
          ) : null}

          {hud.bannerMessage && (
            <div
              className={`px-4 py-2 rounded-lg text-xs font-medium text-center shadow-md border ${
                hud.bannerTone === 'success'
                  ? 'bg-[#10261c]/95 border-emerald-500/50 text-emerald-100'
                  : hud.bannerTone === 'warning'
                    ? 'bg-[#2e1712]/95 border-red-400/50 text-red-100'
                    : 'bg-[#14110f]/90 border-[#f5e2c3]/20 text-[#f7f1e7]'
              }`}
            >
              {hud.bannerMessage}
            </div>
          )}
        </div>

        {/* Top-Right: Clean World-Matched Status Readout + Missions / Pause Buttons */}
        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="px-3.5 py-2 rounded-lg bg-[#14110f]/90 border border-[#f5e2c3]/18 text-right shadow-md">
            <div className="flex items-center justify-end gap-2 text-xs font-mono-num text-[#f7f1e7]">
              <span className="text-amber-400 font-bold">₹{hud.rupees.toLocaleString()}</span>
              <span className="text-[#d6c9b8]/45">·</span>
              <span>{formatDelhiClock(hud.timeOfDay)}</span>
            </div>
            <div className="text-[11px] text-[#d6c9b8]/80 mt-0.5 font-mono-num">
              {hud.isOnFoot ? 'On Foot' : `${hud.speedKmh} km/h`} · {hud.vehicleName ?? hud.currentDistrict}
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenMissions}
              className="h-9 px-3 rounded-lg bg-[#181411]/92 hover:bg-[#26201a] border border-[#f5e2c3]/20 text-xs font-semibold text-amber-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Missions</span>
            </button>
            <button
              type="button"
              onClick={() => engine?.toggleMute()}
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="w-9 h-9 rounded-lg bg-[#181411]/92 hover:bg-[#26201a] border border-[#f5e2c3]/20 text-[#e7dccb] inline-flex items-center justify-center cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => engine?.setPaused(true)}
              aria-label="Pause"
              className="w-9 h-9 rounded-lg bg-[#181411]/92 hover:bg-[#26201a] border border-[#f5e2c3]/20 text-[#e7dccb] inline-flex items-center justify-center cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Contextual Vehicle Interaction Prompt (center-bottom, only when beside a vehicle on foot) */}
      {hud.isOnFoot && hud.nearbyVehicleName && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={() => engine?.triggerTouchInteract()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#14110f] font-bold text-xs shadow-lg cursor-pointer whitespace-nowrap"
          >
            <Car className="w-4 h-4" />
            <span>Press F to drive {hud.nearbyVehicleName}</span>
          </button>
        </div>
      )}

      {/* COLLAPSIBLE BOTTOM CONTROL DOCK (Zero Viewport Occlusion) */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center max-w-[95vw]">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-lg bg-[#14110f]/92 border border-b-0 border-[#f5e2c3]/20 text-[11px] font-semibold text-[#e7dccb] hover:text-amber-300 cursor-pointer whitespace-nowrap"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockOpen ? 'Hide Controls' : 'City Controls · Weather · Vehicles'}</span>
        </button>

        {dockOpen && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 rounded-xl bg-[#14110f]/95 border border-[#f5e2c3]/22 shadow-2xl">
            {/* Time of Day */}
            <div className="flex items-center gap-1">
              {timeOpts.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => engine?.setTimePreset(t.hour)}
                  className="px-2.5 py-1.5 rounded-md bg-[#221d18] hover:bg-[#312a23] text-[11px] font-medium text-[#f7f1e7] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            <div className="h-5 w-px bg-[#f5e2c3]/15 hidden sm:block" />

            {/* Weather */}
            <div className="flex items-center gap-1">
              {weatherOpts.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => engine?.setWeather(w.id)}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    hud.weather === w.id
                      ? 'bg-amber-500 text-[#14110f] font-bold'
                      : 'bg-[#221d18] hover:bg-[#312a23] text-[#e7dccb]'
                  }`}
                >
                  {w.icon}
                  <span>{w.label}</span>
                </button>
              ))}
            </div>

            <div className="h-5 w-px bg-[#f5e2c3]/15 hidden sm:block" />

            {/* Instant Indian Vehicle Summon */}
            <div className="flex items-center gap-1">
              {vehicleOpts.map((v) => (
                <button
                  key={v.kind}
                  type="button"
                  onClick={() => engine?.spawnPlayerVehicle(v.kind)}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                    hud.vehicleKind === v.kind
                      ? 'bg-emerald-600 text-white font-bold'
                      : 'bg-[#221d18] hover:bg-[#312a23] text-[#e7dccb]'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <div className="h-5 w-px bg-[#f5e2c3]/15 hidden sm:block" />

            {/* Mobile Joystick Toggle & Android Quality Preset */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleTouchControls}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  showTouchControls
                    ? 'bg-amber-500 text-[#14110f] font-bold'
                    : 'bg-[#221d18] hover:bg-[#312a23] text-[#e7dccb]'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>Touch Pad</span>
              </button>
              {qualityOpts.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => engine?.setQuality(q.id)}
                  className={`px-2 py-1.5 rounded-md text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                    hud.quality === q.id
                      ? 'bg-[#f5e2c3] text-[#14110f] font-bold'
                      : 'bg-[#221d18] hover:bg-[#312a23] text-[#d6c9b8]'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
