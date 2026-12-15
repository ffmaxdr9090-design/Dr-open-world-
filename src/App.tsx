import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { VicePhoneModal } from './components/VicePhoneModal';
import { ViceEngine } from './game/ViceEngine';
import type {
  CameraMode,
  HeroPowerId,
  HudSnapshot,
  JobKind,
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
  inTank: false,
  inHeli: false,
  vehicleHp: 0,
  vehicleMaxHp: 0,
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
  nearChair: false,
  isSitting: false,
  nearMusic: null,
  isDancing: false,
  playerWooferTrack: -1,
  playerWooferTitle: null,
  canFish: false,
  isFishing: false,
  fishingProgress: 0,
  activeJob: null,
  boatPassengerCount: 0,
  shipPassengerCount: 0,
  taxiMode: false,
  taxiPassengerCount: 0,
  isBegging: false,
  mayorSupport: 0,
  isMayor: false,
  mayorSecondsLeft: 0,
  playerGangCount: 0,
  nearRecruitNpc: null,
  nearRivalGang: null,
  activeGangWar: null,
  activeWitnessCount: 0,
  activeMonster: null,
  schoolGraduates: 0,
  nearCampaignNpc: null,
  nearJobOffer: null,
  nearShowroom: false,
  showroomOpen: false,
  showroomSlots: [],
  showroomSalesCount: 0,
  activeGunDrop: null,
  district: 'Ocean Drive Art Deco Strip',
  currentWeapon: 'pistol',
  ownedWeapons: ['fists', 'pistol', 'smg', 'shotgun', 'carbine'],
  ownedVehicles: ['supercar', 'muscle', 'suv', 'coupe', 'police', 'speedboat', 'jetski'],
  ownedOutfits: ['shadow_cloak', 'vice_coral'],
  currentOutfit: 'shadow_cloak',
  ownedHeroPowers: ['none'],
  equippedHeroPower: 'none',
  isFlyingHero: false,
  inSkyPlanet: false,
  abductionTimerSec: 60,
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
  const [dockCollapsed, setDockCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  const [contextLost, setContextLost] = useState(false);
  const [activeShop, setActiveShop] = useState<ShopCategory | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new ViceEngine(
      mount,
      (snapshot) => setHud(snapshot),
      (lost) => setContextLost(lost),
      (shop) => {
        setPhoneOpen(false);
        setActiveShop(shop.category);
      },
    );
    engineRef.current = engine;

    const handleGlobalKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      } else if (e.code === 'KeyM') {
        setActiveShop(null);
        setPhoneOpen((prev) => !prev);
      } else if (e.code === 'Escape') {
        setActiveShop(null);
        setPhoneOpen(false);
      } else if (e.code === 'KeyC') {
        setCameraMode((prev) => {
          const order: CameraMode[] = ['chase', 'orbit360', 'hood', 'aerial', 'sky'];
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

  const handleStartFishing = useCallback(() => {
    engineRef.current?.startFishing();
  }, []);

  const handleStartJob = useCallback((kind: JobKind) => {
    engineRef.current?.startJob(kind);
  }, []);

  const handleCancelJob = useCallback(() => {
    engineRef.current?.cancelJob();
  }, []);

  const handleOrderGunDrop = useCallback((id: WeaponId): boolean => {
    return engineRef.current?.orderWeaponDelivery(id) ?? false;
  }, []);

  const handleCapturePhoto = useCallback((): string => {
    return engineRef.current?.captureCameraPhoto() ?? '';
  }, []);

  const handleAddPhoto = useCallback((dataUrl: string) => {
    setPhotos((prev) => [dataUrl, ...prev].slice(0, 12));
  }, []);

  const handleToggleBegging = useCallback(() => {
    engineRef.current?.toggleBegging();
  }, []);

  const handleToggleTaxiMode = useCallback(() => {
    engineRef.current?.toggleTaxiMode();
  }, []);

  const handleAcceptJobOffer = useCallback(() => {
    engineRef.current?.acceptNearbyJobOffer();
  }, []);

  const handleDeclineJobOffer = useCallback(() => {
    engineRef.current?.declineNearbyJobOffer();
  }, []);

  const handleGiveCampaignCash = useCallback((amount: 100 | 500) => {
    engineRef.current?.giveCampaignCashToNearbyNpc(amount);
  }, []);

  const handleBoostMayorSupport = useCallback((amount: 100 | 500) => {
    engineRef.current?.boostMayorSupportWithCash(amount);
  }, []);

  const handleToggleShowroomOpen = useCallback(() => {
    engineRef.current?.toggleShowroomOpen();
  }, []);

  const handleSellCurrentCar = useCallback(() => {
    engineRef.current?.sellCurrentVehicleAtShowroom();
  }, []);

  const handleStockDrivenCar = useCallback(() => {
    engineRef.current?.stockVehicleInShowroom('coupe', true);
  }, []);

  const handleStockShowroomCar = useCallback((kind: VehicleKind, fromDrivenCar = false) => {
    engineRef.current?.stockVehicleInShowroom(kind, fromDrivenCar);
  }, []);

  const handleSellShowroomSlot = useCallback((slotIndex: number) => {
    engineRef.current?.sellShowroomSlotNow(slotIndex);
  }, []);

  const handleRecruitNpc = useCallback((join: boolean) => {
    engineRef.current?.recruitNearbyNpc(join);
  }, []);

  const handleStartGangFight = useCallback(() => {
    engineRef.current?.startNearbyGangFight();
  }, []);

  const handleSetHeliAscend = useCallback((active: boolean) => {
    engineRef.current?.setHeliAscend(active);
  }, []);

  const handleSetHeliDescend = useCallback((active: boolean) => {
    engineRef.current?.setHeliDescend(active);
  }, []);

  const handleBuyHeroPower = useCallback((id: Exclude<HeroPowerId, 'none'>): boolean => {
    return engineRef.current?.buyHeroPower(id) ?? false;
  }, []);

  const handleEquipHeroPower = useCallback((id: HeroPowerId) => {
    engineRef.current?.equipHeroPower(id);
  }, []);

  const handleUseHeroPower = useCallback(() => {
    engineRef.current?.useHeroPower();
  }, []);

  const handleSetHeroFlyAscend = useCallback((active: boolean) => {
    engineRef.current?.setHeroFlyAscend(active);
  }, []);

  const handleSetHeroFlyDescend = useCallback((active: boolean) => {
    engineRef.current?.setHeroFlyDescend(active);
  }, []);

  return (
    <main className="relative w-screen h-dvh overflow-hidden bg-[#090d16]">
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
        onToggleBegging={handleToggleBegging}
        onToggleTaxiMode={handleToggleTaxiMode}
        onAcceptJobOffer={handleAcceptJobOffer}
        onDeclineJobOffer={handleDeclineJobOffer}
        onGiveCampaignCash={handleGiveCampaignCash}
        onToggleShowroomOpen={handleToggleShowroomOpen}
        onSellCurrentCar={handleSellCurrentCar}
        onStockDrivenCar={handleStockDrivenCar}
        onCycleWoofer={handleCycleWoofer}
        phoneOpen={phoneOpen}
        onTogglePhone={() => setPhoneOpen((prev) => !prev)}
        onStartFishing={handleStartFishing}
        onCancelJob={handleCancelJob}
        onRecruitNpc={handleRecruitNpc}
        onStartGangFight={handleStartGangFight}
        onSetHeliAscend={handleSetHeliAscend}
        onSetHeliDescend={handleSetHeliDescend}
        onUseHeroPower={handleUseHeroPower}
        onSetHeroFlyAscend={handleSetHeroFlyAscend}
        onSetHeroFlyDescend={handleSetHeroFlyDescend}
      />

      {phoneOpen && (
        <VicePhoneModal
          hud={hud}
          photos={photos}
          onAddPhoto={handleAddPhoto}
          onCapturePhoto={handleCapturePhoto}
          onOrderGunDrop={handleOrderGunDrop}
          onStartJob={handleStartJob}
          onCancelJob={handleCancelJob}
          onToggleShowroomOpen={handleToggleShowroomOpen}
          onStockShowroomCar={handleStockShowroomCar}
          onSellShowroomSlot={handleSellShowroomSlot}
          onBoostMayorSupport={handleBoostMayorSupport}
          onBuyVehicle={handleBuyVehicle}
          onBuyHeroPower={handleBuyHeroPower}
          onEquipHeroPower={handleEquipHeroPower}
          onClose={() => setPhoneOpen(false)}
        />
      )}
    </main>
  );
}
