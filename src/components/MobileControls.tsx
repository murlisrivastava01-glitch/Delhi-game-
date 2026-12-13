import React, { useRef, useState } from 'react';
import { ArrowUp, Car, Megaphone, Octagon, Zap } from 'lucide-react';
import type { DelhiLifeEngine } from '../game/engine';
import type { HudSnapshot } from '../game/types';

interface MobileControlsProps {
  engine: DelhiLifeEngine | null;
  hud: HudSnapshot;
}

export const MobileControls: React.FC<MobileControlsProps> = ({ engine, hud }) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const joyTouchId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const camTouchId = useRef<number | null>(null);
  const camLast = useRef({ x: 0, y: 0 });
  const maxRadius = 46;

  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    joyTouchId.current = t.identifier;
    updateJoystick(t.clientX, t.clientY);
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoystick(t.clientX, t.clientY);
        break;
      }
    }
  };

  const handleJoyEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        setKnobOffset({ x: 0, y: 0 });
        engine?.setTouchJoystick(0, 0);
        break;
      }
    }
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyCenter.current.x;
    const dy = clientY - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const nx = Math.cos(angle) * clamped;
    const ny = Math.sin(angle) * clamped;
    setKnobOffset({ x: nx, y: ny });

    const normX = dist > 6 ? nx / maxRadius : 0;
    const normY = dist > 6 ? -ny / maxRadius : 0;
    engine?.setTouchJoystick(normX, normY);
  };

  // Right-side invisible touch-drag region for smooth camera look-around
  const handleCamStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (camTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    camTouchId.current = t.identifier;
    camLast.current = { x: t.clientX, y: t.clientY };
  };

  const handleCamMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (camTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === camTouchId.current) {
        engine?.addTouchCameraOrbit(t.clientX - camLast.current.x, t.clientY - camLast.current.y);
        camLast.current = { x: t.clientX, y: t.clientY };
        break;
      }
    }
  };

  const handleCamEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (camTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === camTouchId.current) {
        camTouchId.current = null;
        break;
      }
    }
  };

  const canEnterOrExit = !hud.isOnFoot || Boolean(hud.nearbyVehicleName);

  return (
    <div className="fixed inset-0 pointer-events-none z-20">
      {/* Right-half camera orbit swipe area */}
      <div
        className="pointer-events-auto touch-control-surface absolute top-16 right-0 bottom-44 left-1/2"
        onTouchStart={handleCamStart}
        onTouchMove={handleCamMove}
        onTouchEnd={handleCamEnd}
        onTouchCancel={handleCamEnd}
      />

      {/* Left Virtual Analog Joystick */}
      <div
        className="pointer-events-auto touch-control-surface fixed bottom-20 left-5 w-32 h-32 rounded-full bg-[#14110f]/75 border-2 border-[#f5e2c3]/25 flex items-center justify-center shadow-lg"
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      >
        <div className="w-16 h-16 rounded-full border border-[#f5e2c3]/15" />
        <div
          className="absolute w-14 h-14 rounded-full bg-amber-500/90 border-2 border-[#fef3c7]/80 shadow-md"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Ergonomic Android Action Cluster (>= 48px targets) */}
      <div className="pointer-events-auto fixed bottom-20 right-5 flex flex-col items-end gap-3">
        <div className="flex items-center gap-3">
          {!hud.isOnFoot && (
            <button
              type="button"
              onTouchStart={(e) => {
                e.preventDefault();
                engine?.setTouchHorn(true);
              }}
              onTouchEnd={() => engine?.setTouchHorn(false)}
              onMouseDown={() => engine?.setTouchHorn(true)}
              onMouseUp={() => engine?.setTouchHorn(false)}
              onMouseLeave={() => engine?.setTouchHorn(false)}
              aria-label="Horn"
              className="touch-control-surface w-12 h-12 rounded-full bg-[#1a1613]/90 border border-[#f5e2c3]/25 text-amber-300 flex items-center justify-center active:scale-95"
            >
              <Megaphone className="w-5 h-5" />
            </button>
          )}

          {canEnterOrExit && (
            <button
              type="button"
              onTouchStart={(e) => {
                e.preventDefault();
                engine?.triggerTouchInteract();
              }}
              onClick={() => engine?.triggerTouchInteract()}
              className="touch-control-surface h-12 px-4 rounded-full bg-amber-500 text-[#14110f] font-semibold text-xs flex items-center gap-1.5 shadow-md active:scale-95 whitespace-nowrap"
            >
              <Car className="w-4 h-4" />
              <span>{hud.isOnFoot ? 'Enter' : 'Exit'}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {hud.isOnFoot ? (
            <>
              <button
                type="button"
                onTouchStart={(e) => {
                  e.preventDefault();
                  engine?.setTouchSprint(true);
                }}
                onTouchEnd={() => engine?.setTouchSprint(false)}
                onMouseDown={() => engine?.setTouchSprint(true)}
                onMouseUp={() => engine?.setTouchSprint(false)}
                onMouseLeave={() => engine?.setTouchSprint(false)}
                aria-label="Run"
                className="touch-control-surface w-14 h-14 rounded-full bg-[#1a1613]/90 border border-[#f5e2c3]/25 text-[#f7f1e7] flex flex-col items-center justify-center text-[10px] font-semibold active:scale-95"
              >
                <Zap className="w-4 h-4 text-amber-400" />
                <span>RUN</span>
              </button>
              <button
                type="button"
                onTouchStart={(e) => {
                  e.preventDefault();
                  engine?.triggerTouchJump();
                }}
                onClick={() => engine?.triggerTouchJump()}
                aria-label="Jump"
                className="touch-control-surface w-16 h-16 rounded-full bg-[#241e19]/95 border-2 border-amber-400/70 text-[#f7f1e7] flex flex-col items-center justify-center text-[11px] font-bold active:scale-95"
              >
                <ArrowUp className="w-5 h-5 text-amber-400" />
                <span>JUMP</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onTouchStart={(e) => {
                e.preventDefault();
                engine?.setTouchBrake(true);
              }}
              onTouchEnd={() => engine?.setTouchBrake(false)}
              onMouseDown={() => engine?.setTouchBrake(true)}
              onMouseUp={() => engine?.setTouchBrake(false)}
              onMouseLeave={() => engine?.setTouchBrake(false)}
              aria-label="Brake"
              className="touch-control-surface w-16 h-16 rounded-full bg-[#3a1616]/90 border-2 border-red-400/75 text-red-100 flex flex-col items-center justify-center text-[11px] font-bold active:scale-95"
            >
              <Octagon className="w-5 h-5 text-red-400" />
              <span>BRAKE</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
