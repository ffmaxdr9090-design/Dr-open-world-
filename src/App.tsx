import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { ViceEngine } from './game/ViceEngine';
import type {
  CameraMode,
  HudSnapshot,
  OutfitId,
  RadioStation,
  ShopCategory,
  TimeOfDay,
  VehicleKind,
  WeaponId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  cash: 2500,
  health: 100,
  maxHealth: 100,
  wantedLevel: 0,
  wantedCooldownPct: 0,
  wantedSecondsLeft: 0,
  inVehicle: false,
  inBoat: false,
  inWater: false,
  onShipDeck: false,
  pilotingShip: false,
  vehicleName: '',
  speedKmh: 0,
  gear: 'N',
  isDrifting: false,
  nearVehicleName: null,
  nearVehicleIsBoat: false,
  nearShipName: null,
  nearMissionTitle: null,
  nearBeggar: null,
  nearShop: null,
  nearLift: null,
  ridingLift: false,
  nearMusic: null,
  isDancing: false,
  playerWooferTrack: -1,
  playerWooferTitle: null,
  district: 'Ocean Drive Art Deco Strip',
  currentWeapon: 'pistol',
  ownedWeapons: ['fists', 'pistol', 'smg', 'shotgun', 'carbine'],
  ownedVehicles: ['supercar', 'muscle', 'suv', 'coupe', 'police', 'speedboat', 'jetski'],
  ownedOutfits: ['vice_coral'],
  currentOutfit: 'vice_coral',
  timeOfDayPhase: 'sunset',
  clockLabel: '16:53',
  activeMission: null,
  toast: null,
  stuntBonusText: null,
  playerX: 67.2,
  playerZ: -12,
  playerRotY: Math.PI / 2,
  minimapEntities: [],
  missionsCompleted: 0,
  bestDriftCash: 0,
  wasted: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ViceEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('sunset');
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [radioStation, setRadioStation] = useState<RadioStation>('off');
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [activeShop, setActiveShop] = useState<ShopCategory | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new ViceEngine(
      mount,
      (snapshot) => setHud(snapshot),
      (lost) => setContextLost(lost),
      (shop) => setActiveShop(shop.category),
    );
    engineRef.current = engine;

    const handleGlobalKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      } else if (e.code === 'Escape') {
        setActiveShop(null);
      } else if (e.code === 'KeyC') {
        setCameraMode((prev) => {
          const order: CameraMode[] = ['chase', 'hood', 'aerial'];
          return order[(order.indexOf(prev) + 1) % order.length];
        });
      }
    };
    window.addEventListener('keydown', handleGlobalKey);

    return () => {
      window.removeEventListener('keydown', handleGlobalKey);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleTimeOfDay = useCallback((tod: TimeOfDay) => {
    setTimeOfDay(tod);
    engineRef.current?.setTimeOfDay(tod);
  }, []);

  const handleCameraMode = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    engineRef.current?.setCameraMode(mode);
  }, []);

  const handleRadioStation = useCallback((station: RadioStation) => {
    setRadioStation(station);
    engineRef.current?.setRadioStation(station);
  }, []);

  const handleToggleMute = useCallback(() => {
    if (!engineRef.current) return;
    setMuted(engineRef.current.toggleMute());
  }, []);

  const handleSpawnVehicle = useCallback((kind: VehicleKind) => {
    engineRef.current?.spawnPlayerRide(kind);
  }, []);

  const handleBuyVehicle = useCallback((kind: VehicleKind) => {
    engineRef.current?.buyVehicle(kind);
    setActiveShop(null);
  }, []);

  const handleBuyWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.buyWeapon(id);
  }, []);

  const handleBuyOutfit = useCallback((id: OutfitId) => {
    engineRef.current?.buyOutfit(id);
  }, []);

  const handleStartMission = useCallback((id: string) => {
    engineRef.current?.startMissionById(id);
  }, []);

  const handleInteract = useCallback(() => {
    engineRef.current?.triggerInteract();
  }, []);

  const handleAnalogMove = useCallback((x: number, y: number) => {
    engineRef.current?.setAnalogMove(x, y);
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleCycleWeapon = useCallback((dir: 1 | -1) => {
    engineRef.current?.cycleWeapon(dir);
  }, []);

  const handleSetFiring = useCallback((active: boolean) => {
    engineRef.current?.setFiring(active);
  }, []);

  const handleDonate = useCallback((amount: 5 | 10 | 15) => {
    engineRef.current?.donateToNearbyBeggar(amount);
  }, []);

  const handleToggleDance = useCallback(() => {
    engineRef.current?.toggleDance();
  }, []);

  const handleCycleWoofer = useCallback((dir: 1 | -1) => {
    engineRef.current?.cyclePlayerWoofer(dir);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#090d16]">
      {/* Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Graceful Fallback if WebGL context is lost */}
      {contextLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d16]/95 p-6 text-center">
          <div className="max-w-sm rounded-lg border border-white/15 bg-slate-900 p-6">
            <h1 className="font-display text-xl font-bold text-white">Graphics Context Suspended</h1>
            <p className="mt-2 text-sm text-slate-300">
              WebGL rendering paused by your browser. Reload the page to restore the 3D Vice Coast viewport.
            </p>
          </div>
        </div>
      )}

      {/* Semantic HUD Overlay */}
      <GameHud
        hud={hud}
        timeOfDay={timeOfDay}
        cameraMode={cameraMode}
        radioStation={radioStation}
        muted={muted}
        dockCollapsed={dockCollapsed}
        activeShop={activeShop}
        onOpenShop={setActiveShop}
        onCloseShop={() => setActiveShop(null)}
        onToggleDock={() => setDockCollapsed((prev) => !prev)}
        onChangeTimeOfDay={handleTimeOfDay}
        onChangeCameraMode={handleCameraMode}
        onChangeRadioStation={handleRadioStation}
        onToggleMute={handleToggleMute}
        onSpawnVehicle={handleSpawnVehicle}
        onBuyVehicle={handleBuyVehicle}
        onBuyWeapon={handleBuyWeapon}
        onBuyOutfit={handleBuyOutfit}
        onStartMission={handleStartMission}
        onInteract={handleInteract}
        onAnalogMove={handleAnalogMove}
        onJump={handleJump}
        onCycleWeapon={handleCycleWeapon}
        onSetFiring={handleSetFiring}
        onDonate={handleDonate}
        onToggleDance={handleToggleDance}
        onCycleWoofer={handleCycleWoofer}
      />
    </main>
  );
}
