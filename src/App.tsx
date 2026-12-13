import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { MissionsModal } from './components/MissionsModal';
import { MobileControls } from './components/MobileControls';
import { TitleScreen } from './components/TitleScreen';
import { DelhiLifeEngine } from './game/engine';
import type { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  playerX: 0,
  playerY: 0,
  playerZ: 48,
  playerHeading: Math.PI,
  speedKmh: 0,
  isOnFoot: true,
  vehicleKind: null,
  vehicleName: null,
  nearbyVehicleName: null,
  nearbyVehicleKind: null,
  currentDistrict: 'India Gate',
  timeOfDay: 16.3,
  weather: 'clear',
  rupees: 250,
  missionsCompleted: 0,
  activeMission: null,
  gpsTarget: null,
  gpsDistance: null,
  bannerMessage: null,
  bannerTone: 'info',
  minimapVehicles: [],
  metroPos: { x: -182, z: -135 },
  fps: 60,
  quality: 'high',
  muted: false,
  isTouchDevice: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DelhiLifeEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [touchOverride, setTouchOverride] = useState<boolean | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    try {
      const engine = new DelhiLifeEngine(mount, (snapshot) => {
        setHud(snapshot);
      });
      engineRef.current = engine;
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'Unable to initialize 3D WebGL context.');
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const showTouchControls = touchOverride !== null ? touchOverride : hud.isTouchDevice;

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#120f0d]">
      {/* Isolated WebGL Canvas Container — React HUD updates never tear down or re-mount the canvas */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#14110f] text-[#f7f1e7]">
          <div className="max-w-md p-6 rounded-xl border border-[#f5e2c3]/20 bg-[#1d1814] text-center">
            <h1 className="font-display text-2xl font-bold text-amber-400">DELHI LIFE</h1>
            <p className="text-sm text-[#e7dccb]/85 mt-2">{webglError}</p>
          </div>
        </div>
      )}

      {!webglError && hud.screen === 'title' && (
        <TitleScreen
          onStart={() => engineRef.current?.startGame()}
          rupees={hud.rupees}
          missionsCompleted={hud.missionsCompleted}
        />
      )}

      {!webglError && hud.screen === 'playing' && (
        <>
          <GameHUD
            engine={engineRef.current}
            hud={hud}
            showTouchControls={showTouchControls}
            onToggleTouchControls={() => setTouchOverride(!showTouchControls)}
            onOpenMissions={() => engineRef.current?.setPaused(true)}
          />
          {showTouchControls && <MobileControls engine={engineRef.current} hud={hud} />}
        </>
      )}

      {!webglError && hud.screen === 'paused' && (
        <MissionsModal
          engine={engineRef.current}
          hud={hud}
          onClose={() => engineRef.current?.setPaused(false)}
        />
      )}
    </main>
  );
}
