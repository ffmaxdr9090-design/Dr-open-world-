import { useState } from 'react';
import {
  ArrowUp,
  Camera,
  Car,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Flag,
  Heart,
  HelpCircle,
  Music,
  Radio,
  Shirt,
  ShoppingBag,
  Sparkles,
  Speaker,
  Star,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  OUTFITS,
  VEHICLE_SPECS,
  WEAPONS,
  WEAPON_ORDER,
  type CameraMode,
  type HudSnapshot,
  type OutfitId,
  type RadioStation,
  type ShopCategory,
  type TimeOfDay,
  type VehicleKind,
  type WeaponId,
} from '../game/types';
import { MISSIONS } from '../game/world';
import { RadarMinimap } from './RadarMinimap';
import { VirtualJoystick } from './VirtualJoystick';

interface GameHudProps {
  hud: HudSnapshot;
  timeOfDay: TimeOfDay;
  cameraMode: CameraMode;
  radioStation: RadioStation;
  muted: boolean;
  dockCollapsed: boolean;
  activeShop: ShopCategory | null;
  onOpenShop: (category: ShopCategory) => void;
  onCloseShop: () => void;
  onToggleDock: () => void;
  onChangeTimeOfDay: (tod: TimeOfDay) => void;
  onChangeCameraMode: (mode: CameraMode) => void;
  onChangeRadioStation: (station: RadioStation) => void;
  onToggleMute: () => void;
  onSpawnVehicle: (kind: VehicleKind) => void;
  onBuyVehicle: (kind: VehicleKind) => void;
  onBuyWeapon: (id: WeaponId) => void;
  onBuyOutfit: (id: OutfitId) => void;
  onStartMission: (missionId: string) => void;
  onInteract: () => void;
  onAnalogMove: (x: number, y: number) => void;
  onJump: () => void;
  onCycleWeapon: (dir: 1 | -1) => void;
  onSetFiring: (active: boolean) => void;
  onDonate: (amount: 5 | 10 | 15) => void;
  onToggleDance: () => void;
  onCycleWoofer: (dir: 1 | -1) => void;
}

const ALL_VEHICLE_KINDS: VehicleKind[] = [
  'hypercar',
  'sportbike',
  'offroad',
  'supercar',
  'muscle',
  'suv',
  'coupe',
  'police',
  'speedboat',
  'jetski',
];

export function GameHud({
  hud,
  timeOfDay,
  cameraMode,
  radioStation,
  muted,
  dockCollapsed,
  activeShop,
  onOpenShop,
  onCloseShop,
  onToggleDock,
  onChangeTimeOfDay,
  onChangeCameraMode,
  onChangeRadioStation,
  onToggleMute,
  onSpawnVehicle,
  onBuyVehicle,
  onBuyWeapon,
  onBuyOutfit,
  onStartMission,
  onInteract,
  onAnalogMove,
  onJump,
  onCycleWeapon,
  onSetFiring,
  onDonate,
  onToggleDance,
  onCycleWoofer,
}: GameHudProps) {
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'garage' | 'missions' | 'controls'>('none');

  const toggleDrawer = (drawer: 'garage' | 'missions' | 'controls') => {
    setActiveDrawer((prev) => (prev === drawer ? 'none' : drawer));
  };

  const activeWeaponSpec = WEAPONS[hud.currentWeapon];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4">
      {/* TOP BAR: Radar + Stats (Top-Left) and Active Mission / Toast (Top-Center) */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Radar Minimap & Player Readout */}
        <div className="pointer-events-auto flex items-start gap-3">
          <RadarMinimap
            playerX={hud.playerX}
            playerZ={hud.playerZ}
            playerRotY={hud.playerRotY}
            entities={hud.minimapEntities}
            wantedLevel={hud.wantedLevel}
          />

          <div className="bg-[#0b101d]/90 border border-white/12 rounded-lg px-3.5 py-2.5 shadow-lg min-w-[210px]">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-display text-sm font-bold tracking-wide text-white whitespace-nowrap">
                Vice Horizon
              </span>
              <span className="font-mono-num text-sm font-bold text-emerald-400 whitespace-nowrap">
                ${hud.cash.toLocaleString()}
              </span>
            </div>

            <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-slate-300">
              <span className="truncate max-w-[175px]">{hud.district}</span>
              <span className="font-mono-num text-[11px] text-amber-300 shrink-0">
                {hud.clockLabel}
              </span>
            </div>

            {/* Health Bar */}
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[11px] font-medium text-slate-400">HP</span>
              <div className="h-1.5 flex-1 bg-slate-800 rounded-sm overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.health > 40 ? 'bg-emerald-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100))}%` }}
                />
              </div>
              <span className="font-mono-num text-[11px] text-slate-300 w-7 text-right">
                {hud.health}
              </span>
            </div>

            {/* Wanted Stars */}
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1" aria-label={`Wanted level ${hud.wantedLevel} of 5`}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={13}
                    className={
                      star <= hud.wantedLevel
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-700 fill-slate-800'
                    }
                  />
                ))}
              </div>
              {hud.wantedLevel > 0 ? (
                <span className="text-[11px] font-mono-num text-rose-400 font-semibold whitespace-nowrap">
                  Pursuit {hud.wantedSecondsLeft}s
                </span>
              ) : (
                <span className="text-[11px] text-slate-400 whitespace-nowrap font-mono-num">
                  {hud.missionsCompleted} Contracts
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Top-Center: Active Mission Objective / Event Toast */}
        <div className="flex flex-col items-center gap-2 max-w-md mx-auto">
          {hud.activeMission && (
            <div className="bg-[#0b101d]/92 border border-amber-400/35 rounded-lg px-4 py-2 text-center shadow-lg">
              <div className="flex items-center justify-center gap-2 text-xs text-amber-300 font-medium">
                <span>{hud.activeMission.title}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {hud.activeMission.stepIndex}/{hud.activeMission.totalSteps}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-white">
                  {hud.activeMission.timeLeftSec.toFixed(1)}s
                </span>
              </div>
              <div className="mt-0.5 text-sm font-semibold text-white">
                Reach {hud.activeMission.objective}
              </div>
            </div>
          )}

          {hud.stuntBonusText && (
            <div className="bg-[#0b101d]/90 border border-emerald-400/40 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-emerald-300 font-mono-num shadow-md">
              {hud.stuntBonusText}
            </div>
          )}

          {hud.nearMusic && (
            <div className="bg-[#0b101d]/88 border border-pink-400/35 rounded-lg px-3.5 py-1.5 text-xs font-medium text-pink-200 shadow-md flex items-center gap-2">
              <Music size={13} className="text-pink-400 shrink-0" />
              <span className="truncate max-w-[200px]">{hud.nearMusic.title}</span>
              <span className="font-mono-num text-[11px] text-pink-300 shrink-0">
                {hud.nearMusic.volumePct}%
              </span>
            </div>
          )}

          {hud.toast && (
            <div
              className={`bg-[#0b101d]/92 rounded-lg px-4 py-2 text-center shadow-lg border ${
                hud.toast.tone === 'reward'
                  ? 'border-emerald-400/40'
                  : hud.toast.tone === 'warning'
                  ? 'border-rose-400/45'
                  : 'border-white/15'
              }`}
            >
              <div className="text-sm font-semibold text-white">{hud.toast.text}</div>
              {hud.toast.subtext && (
                <div className="text-xs text-slate-300 mt-0.5">{hud.toast.subtext}</div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Spacer (keeps top-right clear per 3D viewport guidelines) */}
        <div className="w-[148px] hidden lg:block" />
      </div>

      {/* CENTER OVERLAYS: Only contextual interaction prompt or Wasted banner */}
      <div className="flex flex-col items-center justify-center gap-3">
        {hud.wasted && (
          <div className="bg-[#0b101d]/95 border border-rose-500/50 rounded-lg px-8 py-4 text-center shadow-2xl">
            <div className="font-display text-3xl font-bold tracking-wider text-rose-400">
              WASTED
            </div>
            <div className="text-xs text-slate-300 mt-1">
              Respawning on Ocean Drive
            </div>
          </div>
        )}

        {!hud.wasted && (hud.nearShipName || hud.nearVehicleName || hud.nearMissionTitle || hud.onShipDeck) && (
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto bg-[#0b101d]/92 hover:bg-slate-900 border border-white/20 rounded-lg px-4 py-2 text-xs font-medium text-white shadow-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {hud.nearShipName
              ? `Press F to board ${hud.nearShipName}`
              : hud.onShipDeck
              ? `Press F to steer ${hud.vehicleName} (or walk off edge to swim)`
              : hud.nearVehicleName
              ? `Press F to ${hud.nearVehicleIsBoat ? 'board' : 'drive'} ${hud.nearVehicleName}`
              : `Press F to start ${hud.nearMissionTitle}`}
          </button>
        )}

        {!hud.wasted && hud.nearLift && !hud.ridingLift && (
          <button
            type="button"
            onClick={onInteract}
            className="pointer-events-auto bg-[#0b101d]/95 hover:bg-slate-900 border border-sky-400/50 rounded-lg px-4 py-2.5 text-xs font-semibold text-sky-300 shadow-xl transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2"
          >
            <ArrowUp size={14} className={hud.nearLift.atTop ? 'rotate-180 text-sky-400' : 'text-sky-400'} />
            <span>
              Press F to ride {hud.nearLift.label} ({hud.nearLift.atTop ? 'Down to Street' : 'Up to Rooftop'})
            </span>
          </button>
        )}

        {!hud.wasted && hud.nearShop && !activeShop && (
          <button
            type="button"
            onClick={() => onOpenShop(hud.nearShop!.category)}
            className="pointer-events-auto bg-[#0b101d]/95 hover:bg-slate-900 border border-emerald-400/50 rounded-lg px-4 py-2.5 text-xs font-semibold text-emerald-300 shadow-xl transition-colors cursor-pointer whitespace-nowrap flex items-center gap-2"
          >
            <ShoppingBag size={14} className="text-emerald-400" />
            <span>Press F to open {hud.nearShop.name}</span>
          </button>
        )}

        {!hud.wasted && hud.nearBeggar && (
          <div className="pointer-events-auto bg-[#0b101d]/94 border border-emerald-400/35 rounded-xl px-4 py-2.5 shadow-xl flex flex-col items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
              <Heart size={13} className="fill-emerald-400 text-emerald-400" />
              <span>
                {hud.nearBeggar.grateful
                  ? 'Thank you for your kindness! Donate more?'
                  : 'Street Citizen asking for help · Donate'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {([5, 10, 15] as const).map((amt) => {
                const canAfford = hud.cash >= amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onDonate(amt)}
                    className={`px-3.5 py-1.5 rounded-lg font-mono-num text-xs font-bold transition-colors whitespace-nowrap ${
                      canAfford
                        ? 'bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-300 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Donate ${amt}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM AREA: Virtual Joystick (Left), Collapsible Dock (Center), Jump + Weapon Switch + Fire (Right) */}
      <div className="relative flex flex-col items-center gap-2">
        {/* Action Controls Row flanking the bottom area */}
        <div className="flex w-full items-end justify-between gap-4">
          {/* Bottom-Left: Analog Virtual Joystick */}
          <div className="pointer-events-auto">
            <VirtualJoystick
              onChange={onAnalogMove}
              label={
                hud.pilotingShip
                  ? 'Steer Ship'
                  : hud.inBoat
                  ? 'Steer Boat'
                  : hud.inVehicle
                  ? 'Steer / Drive'
                  : hud.inWater
                  ? 'Swim'
                  : 'Move'
              }
            />
          </div>

          {/* Bottom-Right: Speedometer + Weapon Switcher + Jump / Fire / Enter-Exit */}
          <div className="pointer-events-auto flex flex-col items-end gap-2">
            {(hud.inVehicle || hud.pilotingShip) && (
              <div className="pointer-events-none bg-[#0b101d]/90 border border-white/12 rounded-lg px-3.5 py-1.5 shadow-lg flex items-baseline gap-2.5">
                <span className="text-xs text-slate-300 truncate max-w-[140px]">
                  {hud.vehicleName}
                </span>
                <span className="font-mono-num text-xl font-bold text-white">
                  {hud.speedKmh}
                </span>
                <span className="text-[11px] text-slate-400">KM/H</span>
                <span className="font-mono-num text-xs font-bold text-amber-400">
                  {hud.inBoat || hud.pilotingShip ? 'SEA' : `G${hud.gear}`}
                </span>
                {hud.isDrifting && !hud.inBoat && !hud.pilotingShip && (
                  <span className="text-[11px] font-semibold text-rose-400">DRIFT</span>
                )}
              </div>
            )}

            {/* Personal Woofer Bar (Always available for Player's 3 songs) */}
            <div className="flex items-center gap-1 bg-[#0b101d]/92 border border-white/15 rounded-lg p-1 shadow-lg">
              <button
                type="button"
                onClick={() => onCycleWoofer(-1)}
                aria-label="Previous woofer song"
                className="p-1.5 rounded-md bg-slate-800/90 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => onCycleWoofer(1)}
                className="px-2 py-1 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:opacity-90"
              >
                <Speaker
                  size={13}
                  className={hud.playerWooferTrack >= 0 ? 'text-fuchsia-400 shrink-0' : 'text-slate-400 shrink-0'}
                />
                <span className={`truncate max-w-[140px] ${hud.playerWooferTrack >= 0 ? 'text-fuchsia-300' : 'text-slate-300'}`}>
                  {hud.playerWooferTitle ?? 'Woofer Off'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onCycleWoofer(1)}
                aria-label="Next woofer song"
                className="p-1.5 rounded-md bg-slate-800/90 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                <ChevronRight size={14} />
              </button>
            </div>

            {/* Weapon Switcher Bar (on foot / ship deck & dry land) */}
            {!hud.inVehicle && !hud.pilotingShip && !hud.inWater && (
              <div className="flex items-center gap-1 bg-[#0b101d]/92 border border-white/15 rounded-lg p-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => onCycleWeapon(-1)}
                  aria-label="Previous weapon"
                  className="p-1.5 rounded-md bg-slate-800/90 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onCycleWeapon(1)}
                  className="px-2.5 py-1 text-xs font-semibold text-amber-300 whitespace-nowrap cursor-pointer hover:text-amber-200"
                >
                  {activeWeaponSpec.name}
                </button>
                <button
                  type="button"
                  onClick={() => onCycleWeapon(1)}
                  aria-label="Next weapon"
                  className="p-1.5 rounded-md bg-slate-800/90 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}

            {/* Primary Action Buttons: Dance, Fire, Jump/Drift/Hop, Enter/Exit/Board/Steer */}
            <div className="flex items-center gap-2">
              {!hud.inVehicle && !hud.pilotingShip && !hud.inWater && (
                <button
                  type="button"
                  onClick={onToggleDance}
                  className={`h-12 px-3.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-lg cursor-pointer whitespace-nowrap select-none transition-colors ${
                    hud.isDancing
                      ? 'bg-fuchsia-500 hover:bg-fuchsia-400 text-white'
                      : 'bg-slate-800/95 hover:bg-slate-700 text-fuchsia-300 border border-fuchsia-400/35'
                  }`}
                >
                  <Sparkles size={15} />
                  <span>{hud.isDancing ? 'Stop' : 'Dance'}</span>
                </button>
              )}

              {!hud.inVehicle && !hud.pilotingShip && !hud.inWater && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSetFiring(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    onSetFiring(false);
                  }}
                  onPointerLeave={() => onSetFiring(false)}
                  onPointerCancel={() => onSetFiring(false)}
                  className="h-12 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-400 text-white font-semibold text-xs flex items-center gap-1.5 shadow-lg cursor-pointer whitespace-nowrap select-none touch-none"
                >
                  <Crosshair size={15} />
                  <span>{hud.currentWeapon === 'fists' ? 'Punch' : 'Shoot'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onJump}
                className="h-12 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 active:bg-sky-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg cursor-pointer whitespace-nowrap select-none"
              >
                <ArrowUp size={15} />
                <span>
                  {hud.pilotingShip || hud.inBoat
                    ? 'Brake'
                    : hud.inVehicle
                    ? 'Drift'
                    : hud.inWater
                    ? 'Hop'
                    : 'Jump'}
                </span>
              </button>

              {(hud.inVehicle || hud.pilotingShip || hud.onShipDeck || hud.nearShipName || hud.nearVehicleName || hud.nearLift) && (
                <button
                  type="button"
                  onClick={onInteract}
                  className="h-12 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-300 text-slate-950 font-bold text-xs shadow-lg cursor-pointer whitespace-nowrap select-none"
                >
                  {hud.pilotingShip
                    ? 'Deck'
                    : hud.onShipDeck
                    ? 'Steer'
                    : hud.nearShipName
                    ? 'Board Ship'
                    : hud.nearLift
                    ? hud.nearLift.atTop
                      ? 'Lift Down'
                      : 'Lift Up'
                    : hud.inVehicle
                    ? 'Exit'
                    : hud.nearVehicleIsBoat
                    ? 'Board'
                    : 'Drive'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Pop-up Drawer above Bottom Dock (Garage / Contracts / Controls) */}
        {!dockCollapsed && activeDrawer !== 'none' && (
          <div className="pointer-events-auto bg-[#0b101d]/95 border border-white/15 rounded-lg p-3 shadow-2xl max-w-[94vw] w-auto">
            {activeDrawer === 'garage' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-300 mr-1">My Garage:</span>
                {hud.ownedVehicles.map((kind) => {
                  const spec = VEHICLE_SPECS[kind];
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => {
                        onSpawnVehicle(kind);
                        setActiveDrawer('none');
                      }}
                      className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {spec.name}
                    </button>
                  );
                })}
              </div>
            )}

            {activeDrawer === 'missions' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-300 mr-1">Contracts:</span>
                {MISSIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onStartMission(m.id);
                      setActiveDrawer('none');
                    }}
                    className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
                  >
                    <span>{m.title}</span>
                    <span className="font-mono-num text-emerald-300">+${m.reward.toLocaleString()}</span>
                  </button>
                ))}
              </div>
            )}

            {activeDrawer === 'controls' && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-200">
                <span><strong className="text-white">Joystick / WASD</strong> Fwd / Back / Left / Right</span>
                <span><strong className="text-white">Drag Screen</strong> Rotate Player / Camera</span>
                <span><strong className="text-white">Q / 1–5</strong> Switch Weapon</span>
                <span><strong className="text-white">Tap / J</strong> Shoot or Punch</span>
                <span><strong className="text-white">Space</strong> Jump / Drift</span>
                <span><strong className="text-white">F / E</strong> Enter or Exit Vehicle</span>
                <span><strong className="text-white">G</strong> Dance</span>
                <span><strong className="text-white">B</strong> Player Woofer</span>
                <span><strong className="text-white">C</strong> Camera</span>
                <span><strong className="text-white">H</strong> Hide HUD</span>
              </div>
            )}
          </div>
        )}

        {/* Collapse / Expand Toggle Tab */}
        <button
          type="button"
          onClick={onToggleDock}
          className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#0b101d]/90 hover:bg-slate-900 border border-white/12 text-[11px] font-medium text-slate-200 shadow transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          <span>{dockCollapsed ? 'Show Controls (H)' : 'Hide Controls (H)'}</span>
        </button>

        {/* Unified Bottom Control Dock */}
        {!dockCollapsed && (
          <div className="pointer-events-auto bg-[#0b101d]/92 border border-white/14 rounded-xl px-3 py-2 shadow-2xl flex flex-wrap items-center justify-center gap-2 max-w-[94vw]">
            {/* Time of Day (Auto-cycles 5m Day / 5m Night) */}
            <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-lg">
              <Sun size={13} className="text-amber-400 mx-1.5 shrink-0" />
              {(['sunset', 'day', 'night'] as const).map((tod) => (
                <button
                  key={tod}
                  type="button"
                  onClick={() => onChangeTimeOfDay(tod)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    (hud.timeOfDayPhase ?? timeOfDay) === tod
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tod}
                </button>
              ))}
            </div>

            {/* Camera Mode */}
            <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-lg">
              <Camera size={13} className="text-sky-400 mx-1.5 shrink-0" />
              {(['chase', 'hood', 'aerial'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeCameraMode(mode)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraMode === mode
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {/* Vice Coast Radio */}
            <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-lg">
              <Radio size={13} className="text-rose-400 mx-1.5 shrink-0" />
              {(
                [
                  { id: 'off', label: 'Off' },
                  { id: 'wave', label: 'Wave 98' },
                  { id: 'bass', label: 'Bass' },
                  { id: 'breeze', label: 'Breeze' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onChangeRadioStation(st.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    radioStation === st.id
                      ? 'bg-rose-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
            </div>

            {/* Garage / Shops / Contracts / Controls Drawers */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleDrawer('garage')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeDrawer === 'garage'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                }`}
              >
                <Car size={14} />
                <span>Vehicles</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenShop(activeShop ? activeShop : 'vehicle')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeShop
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                }`}
              >
                <ShoppingBag size={14} />
                <span>Shops</span>
              </button>

              <button
                type="button"
                onClick={() => toggleDrawer('missions')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeDrawer === 'missions'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                }`}
              >
                <Flag size={14} />
                <span>Contracts</span>
              </button>

              <button
                type="button"
                onClick={() => toggleDrawer('controls')}
                aria-label="Show controls"
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeDrawer === 'controls'
                    ? 'bg-slate-200 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                }`}
              >
                <HelpCircle size={14} />
                <span>Keys</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ROADSIDE SHOP MODAL OVERLAY (Auto Showroom · Ammu-Vice Armory · Horizon Threads Boutique) */}
      {activeShop && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-white/15 bg-[#0b101d] shadow-2xl overflow-hidden flex flex-col max-h-[84vh]">
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5">
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  {activeShop === 'vehicle'
                    ? 'Vice Auto Showroom'
                    : activeShop === 'weapon'
                    ? 'Ammu-Vice Armory'
                    : 'Horizon Threads Boutique'}
                </h2>
                <p className="text-xs text-slate-400">
                  {activeShop === 'vehicle'
                    ? 'Purchase high-performance hypercars, superbikes, 4x4s & boats'
                    : activeShop === 'weapon'
                    ? 'Unlock heavy firepower for street survival'
                    : 'Upgrade your look with signature Vice Coast outfits'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono-num text-sm font-bold text-emerald-400">
                  ${hud.cash.toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={onCloseShop}
                  aria-label="Close shop"
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Category Tabs */}
            <div className="flex items-center gap-2 px-5 pt-3 pb-2 border-b border-white/10 bg-slate-900/40">
              <button
                type="button"
                onClick={() => onOpenShop('vehicle')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  activeShop === 'vehicle'
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:text-white'
                }`}
              >
                <Car size={13} />
                <span>Vehicles</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenShop('weapon')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  activeShop === 'weapon'
                    ? 'bg-rose-500 text-white'
                    : 'bg-slate-800/80 text-slate-300 hover:text-white'
                }`}
              >
                <Crosshair size={13} />
                <span>Weapons</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenShop('clothes')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  activeShop === 'clothes'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800/80 text-slate-300 hover:text-white'
                }`}
              >
                <Shirt size={13} />
                <span>Clothes</span>
              </button>
            </div>

            {/* Shop Catalog Grid */}
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeShop === 'vehicle' &&
                ALL_VEHICLE_KINDS.map((kind) => {
                  const spec = VEHICLE_SPECS[kind];
                  const owned = hud.ownedVehicles.includes(kind);
                  const canAfford = hud.cash >= spec.price;
                  const topKmh = Math.round(spec.maxSpeed * 3.4);
                  return (
                    <div
                      key={kind}
                      className="rounded-lg border border-white/10 bg-slate-900/70 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white">{spec.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5 font-mono-num">
                          Top {topKmh} KM/H · {spec.isBike ? 'Sportbike' : spec.isBoat ? 'Marine' : 'Street'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!owned && !canAfford}
                        onClick={() => onBuyVehicle(kind)}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          owned
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            : canAfford
                            ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {owned ? 'Deliver' : `Buy $${spec.price.toLocaleString()}`}
                      </button>
                    </div>
                  );
                })}

              {activeShop === 'weapon' &&
                WEAPON_ORDER.filter((id) => id !== 'fists').map((id) => {
                  const spec = WEAPONS[id];
                  const owned = hud.ownedWeapons.includes(id);
                  const equipped = hud.currentWeapon === id;
                  const canAfford = hud.cash >= spec.price;
                  return (
                    <div
                      key={id}
                      className="rounded-lg border border-white/10 bg-slate-900/70 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white">{spec.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{spec.desc}</div>
                        <div className="text-[10px] font-mono-num text-amber-300 mt-1">
                          DMG {spec.damage * spec.pellets} · RNG {spec.range}m
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!owned && !canAfford}
                        onClick={() => onBuyWeapon(id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          equipped
                            ? 'bg-amber-400 text-slate-950'
                            : owned
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            : canAfford
                            ? 'bg-rose-500 hover:bg-rose-400 text-white'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {equipped ? 'Equipped' : owned ? 'Equip' : `Buy $${spec.price.toLocaleString()}`}
                      </button>
                    </div>
                  );
                })}

              {activeShop === 'clothes' &&
                OUTFITS.map((outfit) => {
                  const owned = hud.ownedOutfits.includes(outfit.id);
                  const equipped = hud.currentOutfit === outfit.id;
                  const canAfford = hud.cash >= outfit.price;
                  return (
                    <div
                      key={outfit.id}
                      className="rounded-lg border border-white/10 bg-slate-900/70 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="w-7 h-7 rounded-md border border-white/25 shrink-0"
                          style={{ backgroundColor: outfit.swatchCss }}
                        />
                        <div>
                          <div className="text-sm font-semibold text-white">{outfit.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {outfit.price === 0 ? 'Starter Outfit' : 'Designer Collection'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!owned && !canAfford}
                        onClick={() => onBuyOutfit(outfit.id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          equipped
                            ? 'bg-amber-400 text-slate-950'
                            : owned
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            : canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {equipped ? 'Wearing' : owned ? 'Wear' : `Buy $${outfit.price.toLocaleString()}`}
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
