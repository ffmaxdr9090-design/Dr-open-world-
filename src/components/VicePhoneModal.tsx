import { useState } from 'react';
import {
  Anchor,
  Briefcase,
  Camera,
  Car,
  Crosshair,
  Crown,
  Download,
  Home,
  Package,
  Plane,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import {
  HERO_POWERS,
  VEHICLE_SPECS,
  WEAPONS,
  WEAPON_ORDER,
  type HeroPowerId,
  type HudSnapshot,
  type JobKind,
  type VehicleKind,
  type WeaponId,
} from '../game/types';

type PhoneTab = 'home' | 'powers' | 'showroom' | 'camera' | 'guns' | 'jobs';

interface VicePhoneModalProps {
  hud: HudSnapshot;
  photos: string[];
  onAddPhoto: (dataUrl: string) => void;
  onCapturePhoto: () => string;
  onOrderGunDrop: (id: WeaponId) => boolean;
  onStartJob: (kind: JobKind) => void;
  onCancelJob: () => void;
  onToggleShowroomOpen: () => void;
  onStockShowroomCar: (kind: VehicleKind, fromDrivenCar?: boolean) => void;
  onSellShowroomSlot: (slotIndex: number) => void;
  onBoostMayorSupport: (amount: 100 | 500) => void;
  onBuyHeroPower: (id: Exclude<HeroPowerId, 'none'>) => boolean;
  onEquipHeroPower: (id: HeroPowerId) => void;
  onBuyVehicle: (kind: VehicleKind) => void;
  onClose: () => void;
}

const SHOWROOM_CAR_KINDS: VehicleKind[] = [
  'coupe',
  'taxi',
  'muscle',
  'suv',
  'sportbike',
  'supercar',
  'offroad',
  'hypercar',
  'reno_mecha',
  'angel_wing',
];

const JOB_OFFERS: Array<{
  kind: JobKind;
  title: string;
  subtitle: string;
  reward: number;
}> = [
  {
    kind: 'delivery',
    title: 'Express Parcel Delivery',
    subtitle: 'Pick up air-cargo or auto parcels and rush to the drop point.',
    reward: 650,
  },
  {
    kind: 'taxi',
    title: 'Vice City Taxi Fare',
    subtitle: 'Pick up street riders and drive them safely across the island.',
    reward: 850,
  },
  {
    kind: 'boat_ferry',
    title: 'Island Boat / Ship Ferry',
    subtitle: 'Board NPC passengers at docks and sail them to outer islands.',
    reward: 1100,
  },
];

export function VicePhoneModal({
  hud,
  photos,
  onAddPhoto,
  onCapturePhoto,
  onOrderGunDrop,
  onStartJob,
  onCancelJob,
  onToggleShowroomOpen,
  onStockShowroomCar,
  onSellShowroomSlot,
  onBoostMayorSupport,
  onBuyHeroPower,
  onEquipHeroPower,
  onBuyVehicle,
  onClose,
}: VicePhoneModalProps) {
  const [tab, setTab] = useState<PhoneTab>('home');
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const [flashActive, setFlashActive] = useState(false);

  const handleSnap = () => {
    setFlashActive(true);
    const snap = onCapturePhoto();
    if (snap) {
      onAddPhoto(snap);
      setSelectedPhotoIdx(0);
    }
    window.setTimeout(() => setFlashActive(false), 180);
  };

  const activePhoto = photos[selectedPhotoIdx] ?? photos[0] ?? null;
  const ownsChopper = hud.ownedVehicles.includes('chopper');
  const chopperSpec = VEHICLE_SPECS.chopper;

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-2.5 sm:p-4">
      <div className="w-[368px] max-w-[96vw] rounded-3xl border-2 border-slate-600/70 bg-[#0b101d] shadow-2xl overflow-hidden flex flex-col max-h-[86dvh]">
        {/* Phone Top Status Bar */}
        <div className="flex items-center justify-between px-5 pt-3 pb-2.5 bg-slate-900/95 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Smartphone size={14} className="text-sky-400" />
            <span className="font-mono-num text-xs font-semibold text-slate-200">
              {hud.clockLabel}
            </span>
            {hud.isMayor && (
              <span className="inline-flex items-center gap-1 rounded bg-amber-400/20 border border-amber-400/45 px-1.5 py-0.5 text-[10px] font-bold font-mono-num text-amber-300">
                <Crown size={10} />
                MAYOR {Math.floor(hud.mayorSecondsLeft / 60)}:{String(hud.mayorSecondsLeft % 60).padStart(2, '0')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <span className="font-mono-num text-xs font-bold text-emerald-400">
              ${hud.cash.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close phone"
              className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Phone Screen Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tab === 'home' && (
            <>
              {/* Wallet Hero Card */}
              <div className="rounded-xl border border-emerald-400/25 bg-slate-900/90 p-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <Wallet size={14} />
                    <span>Vice Bank Wallet</span>
                  </div>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    {hud.missionsCompleted} Completed
                  </span>
                </div>
                <div className="mt-1.5 font-mono-num text-2xl font-bold text-white">
                  ${hud.cash.toLocaleString()}
                </div>
                <div className="mt-1 text-xs text-slate-400 truncate">
                  Location: {hud.district}
                </div>
              </div>

              {/* Mayor Election Campaign & Immunity Card */}
              <div className="rounded-xl border border-amber-400/35 bg-slate-900/90 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <Crown size={14} />
                    <span>{hud.isMayor ? 'Vice Horizon Mayor' : 'Mayor Election Support'}</span>
                  </div>
                  <span className="font-mono-num text-xs font-bold text-white">
                    {hud.mayorSupport}%
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-200"
                    style={{ width: `${Math.min(100, hud.mayorSupport)}%` }}
                  />
                </div>
                {hud.isMayor ? (
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-300 font-mono-num">
                    <ShieldCheck size={13} />
                    <span>
                      50s Mayor Immunity Active · {hud.mayorSecondsLeft}s left
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <p className="text-[11px] text-slate-400">
                      Give cash to street NPCs or fund rallies to reach 100% and become Mayor.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={hud.cash < 100}
                        onClick={() => onBoostMayorSupport(100)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold font-mono-num ${
                          hud.cash >= 100
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Rally $100 (+20%)
                      </button>
                      <button
                        type="button"
                        disabled={hud.cash < 500}
                        onClick={() => onBoostMayorSupport(500)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold font-mono-num ${
                          hud.cash >= 500
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Fund $500 (+60%)
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Live Drop / Job Status Cards */}
              {hud.activeGunDrop && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-950/35 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-amber-300">
                    <span className="flex items-center gap-1.5">
                      <Plane size={13} />
                      <span>Gun Air-Drop: {hud.activeGunDrop.weaponName}</span>
                    </span>
                    <span className="font-mono-num">
                      {hud.activeGunDrop.stage === 'inbound'
                        ? `${hud.activeGunDrop.etaSec.toFixed(1)}s`
                        : hud.activeGunDrop.stage === 'dropping'
                        ? 'Dropping'
                        : 'On Ground'}
                    </span>
                  </div>
                </div>
              )}

              {hud.activeJob && (
                <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/30 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
                    <span>{hud.activeJob.title}</span>
                    <span className="font-mono-num">+${hud.activeJob.reward}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-200">{hud.activeJob.objective}</div>
                  {(hud.boatPassengerCount > 0 || hud.shipPassengerCount > 0 || hud.taxiPassengerCount > 0) && (
                    <div className="mt-1 text-[11px] font-mono-num text-cyan-300">
                      Passengers Onboard:{' '}
                      {hud.shipPassengerCount || hud.boatPassengerCount || hud.taxiPassengerCount}
                    </div>
                  )}
                </div>
              )}

              {/* Quick Valkyrie Sky Chopper Purchase / Launch Card */}
              <div className="rounded-xl border border-sky-400/35 bg-slate-900/90 p-3 flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                    <Plane size={13} />
                    <span className="truncate">{chopperSpec.name}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">
                    Fly up to Bheriyan City Sky Planet
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!ownsChopper && hud.cash < chopperSpec.price}
                  onClick={() => {
                    onBuyVehicle('chopper');
                    onClose();
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold font-mono-num whitespace-nowrap shrink-0 ${
                    ownsChopper
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                      : hud.cash >= chopperSpec.price
                      ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {ownsChopper ? 'Launch Heli' : `Buy $${chopperSpec.price.toLocaleString()}`}
                </button>
              </div>

              {/* App Grid */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setTab('powers')}
                  className="col-span-2 rounded-xl border border-amber-400/35 bg-slate-900 hover:bg-slate-800 p-3 flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/45 flex items-center justify-center text-amber-300 shrink-0">
                      <Zap size={18} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">Hero Power App</div>
                      <div className="text-[10px] text-slate-400">
                        Spider-Man · Hulk · Iron Man · Superman · Dr. Strange
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono-num font-bold text-amber-300 uppercase shrink-0">
                    {hud.equippedHeroPower === 'none' ? 'Shop' : hud.equippedHeroPower}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('showroom')}
                  className="rounded-xl border border-white/10 bg-slate-900 hover:bg-slate-800 p-3 flex items-center gap-2.5 text-left cursor-pointer transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-300 shrink-0">
                    <Store size={18} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Showroom</div>
                    <div className="text-[10px] text-slate-400">
                      {hud.showroomOpen ? 'OPEN' : 'Closed'} · {hud.showroomSlots.length}/3
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('camera')}
                  className="rounded-xl border border-white/10 bg-slate-900 hover:bg-slate-800 p-3 flex items-center gap-2.5 text-left cursor-pointer transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
                    <Camera size={18} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Camera</div>
                    <div className="text-[10px] text-slate-400">{photos.length} Photos</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('guns')}
                  className="rounded-xl border border-white/10 bg-slate-900 hover:bg-slate-800 p-3 flex items-center gap-2.5 text-left cursor-pointer transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300 shrink-0">
                    <Crosshair size={18} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Gun Drop</div>
                    <div className="text-[10px] text-slate-400">Chopper Crate</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('jobs')}
                  className="rounded-xl border border-white/10 bg-slate-900 hover:bg-slate-800 p-3 flex items-center gap-2.5 text-left cursor-pointer transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
                    <Briefcase size={18} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Jobs</div>
                    <div className="text-[10px] text-slate-400">Taxi / Ferry</div>
                  </div>
                </button>
              </div>
            </>
          )}

          {tab === 'powers' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Sparkles size={14} className="text-amber-300" />
                    <span>Hero Power Store</span>
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Buy Marvel & DC superhero powers with cash
                  </p>
                </div>
                {hud.equippedHeroPower !== 'none' && (
                  <button
                    type="button"
                    onClick={() => onEquipHeroPower('none')}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
                  >
                    Turn Off
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {HERO_POWERS.map((hero) => {
                  const owned = hud.ownedHeroPowers.includes(hero.id);
                  const equipped = hud.equippedHeroPower === hero.id;
                  const canAfford = hud.cash >= hero.price;

                  return (
                    <div
                      key={hero.id}
                      className={`rounded-xl border p-3 flex items-center justify-between gap-2.5 ${
                        equipped
                          ? 'border-amber-400/60 bg-slate-900'
                          : 'border-white/10 bg-slate-900/80'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: hero.accentCss }}
                          />
                          <span className="text-xs font-bold text-white truncate">{hero.name}</span>
                          {hero.canFly && (
                            <span className="text-[9px] font-mono-num px-1 py-0.5 rounded bg-sky-500/20 text-sky-300">
                              FLY
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-300 mt-0.5">{hero.moveDesc}</div>
                        <div className="text-[10px] text-slate-400">{hero.powerDesc}</div>
                      </div>
                      <button
                        type="button"
                        disabled={!owned && !canAfford}
                        onClick={() => {
                          if (equipped) {
                            onEquipHeroPower('none');
                          } else if (owned) {
                            onEquipHeroPower(hero.id);
                            onClose();
                          } else {
                            const ok = onBuyHeroPower(hero.id);
                            if (ok) onClose();
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold font-mono-num whitespace-nowrap shrink-0 transition-colors ${
                          equipped
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                            : owned
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                            : canAfford
                            ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {equipped ? 'Active' : owned ? 'Equip' : `$${hero.price.toLocaleString()}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'showroom' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">My Car Showroom</h3>
                  <p className="text-[11px] text-slate-400">
                    Ocean Drive South · {hud.showroomSalesCount} Total Sales
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleShowroomOpen}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    hud.showroomOpen
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-slate-700 hover:bg-slate-600 text-white'
                  }`}
                >
                  {hud.showroomOpen ? 'OPEN' : 'CLOSED'}
                </button>
              </div>

              {/* Active Display Bays */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-300">
                  Display Bays ({hud.showroomSlots.length}/3)
                </div>
                {hud.showroomSlots.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/15 bg-slate-900/50 p-3 text-xs text-slate-400 text-center">
                    No cars parked in your showroom yet. Stock one below and open the lot for NPC buyers!
                  </div>
                ) : (
                  hud.showroomSlots.map((slot) => (
                    <div
                      key={slot.slotIndex}
                      className="rounded-xl border border-teal-400/35 bg-slate-900/85 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          Bay {slot.slotIndex + 1}: {slot.name}
                        </div>
                        <div className="text-[11px] font-mono-num text-emerald-300">
                          NPC Ask: ${slot.price.toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSellShowroomSlot(slot.slotIndex)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] font-mono-num whitespace-nowrap cursor-pointer"
                      >
                        Quick Sell ${Math.round(slot.price * 0.85).toLocaleString()}
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Stock New Cars to Bays */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-300">
                  Stock Cars to Showroom Floor
                </div>
                <div className="space-y-1.5">
                  {SHOWROOM_CAR_KINDS.map((kind) => {
                    const spec = VEHICLE_SPECS[kind];
                    const owned = hud.ownedVehicles.includes(kind);
                    const cost = owned ? 250 : Math.round(spec.price * 0.65);
                    const ask = owned
                      ? Math.round(spec.price * 0.9 + 550)
                      : Math.round(spec.price * 1.15 + 400);
                    const full = hud.showroomSlots.length >= 3;
                    const canAfford = hud.cash >= cost;
                    return (
                      <div
                        key={kind}
                        className="rounded-xl border border-white/10 bg-slate-900/75 p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{spec.name}</div>
                          <div className="text-[10px] font-mono-num text-slate-400">
                            Sells for ${ask.toLocaleString()}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={full || !canAfford}
                          onClick={() => onStockShowroomCar(kind, false)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold font-mono-num whitespace-nowrap ${
                            full || !canAfford
                              ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                              : 'bg-teal-500 hover:bg-teal-400 text-slate-950 cursor-pointer'
                          }`}
                        >
                          Stock ${cost.toLocaleString()}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'camera' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white">Vice Snap Camera</h3>
                  <p className="text-[11px] text-slate-400">
                    Capture live 3D city & mountain shots
                  </p>
                </div>
                <span className="font-mono-num text-xs text-slate-300">
                  {photos.length} Saved
                </span>
              </div>

              <div className="relative rounded-xl overflow-hidden border border-white/15 bg-slate-950 aspect-video flex items-center justify-center">
                {activePhoto ? (
                  <img
                    src={activePhoto}
                    alt="Captured Vice Horizon scene"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center px-4">
                    <Camera size={24} className="mx-auto text-slate-500 mb-1.5" />
                    <p className="text-xs text-slate-400">
                      Press Snap Photo to capture your current view
                    </p>
                  </div>
                )}
                {flashActive && <div className="absolute inset-0 bg-white/85" />}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSnap}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Camera size={15} />
                  <span>Snap Photo</span>
                </button>
                {activePhoto && (
                  <a
                    href={activePhoto}
                    download={`vice-horizon-snap-${selectedPhotoIdx + 1}.jpg`}
                    className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download size={14} />
                    <span>Save</span>
                  </a>
                )}
              </div>

              {photos.length > 0 && (
                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {photos.slice(0, 8).map((url, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedPhotoIdx(idx)}
                      className={`aspect-video rounded-md overflow-hidden border cursor-pointer ${
                        idx === selectedPhotoIdx ? 'border-sky-400' : 'border-white/15'
                      }`}
                    >
                      <img src={url} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'guns' && (
            <div className="space-y-2.5">
              <div>
                <h3 className="text-sm font-bold text-white">Gun Delivery App</h3>
                <p className="text-[11px] text-slate-400">
                  Order firearms by helicopter air-drop right to your spot.
                </p>
              </div>

              {hud.activeGunDrop && (
                <div className="rounded-xl border border-amber-400/45 bg-amber-950/40 p-2.5 text-xs text-amber-200 flex items-center justify-between">
                  <span className="font-semibold">
                    Chopper{' '}
                    {hud.activeGunDrop.stage === 'inbound'
                      ? 'Inbound'
                      : hud.activeGunDrop.stage === 'dropping'
                      ? 'Dropping Crate'
                      : 'Landed'}
                  </span>
                  <span className="font-mono-num">
                    {hud.activeGunDrop.stage === 'inbound'
                      ? `${hud.activeGunDrop.etaSec.toFixed(1)}s`
                      : 'Collect Crate'}
                  </span>
                </div>
              )}

              <div className="space-y-2">
                {WEAPON_ORDER.filter((id) => id !== 'fists').map((id) => {
                  const spec = WEAPONS[id];
                  const owned = hud.ownedWeapons.includes(id);
                  const dropPrice = owned ? 150 : spec.price;
                  const canAfford = hud.cash >= dropPrice;
                  const busy = Boolean(hud.activeGunDrop);

                  return (
                    <div
                      key={id}
                      className="rounded-xl border border-white/10 bg-slate-900/80 p-3 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{spec.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono-num mt-0.5">
                          DMG {spec.damage * spec.pellets} · RNG {spec.range}m
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford || busy}
                        onClick={() => {
                          const ok = onOrderGunDrop(id);
                          if (ok) onClose();
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono-num whitespace-nowrap shrink-0 transition-colors ${
                          busy || !canAfford
                            ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            : 'bg-rose-500 hover:bg-rose-400 text-white cursor-pointer'
                        }`}
                      >
                        {owned ? 'Drop $150' : `Order $${dropPrice.toLocaleString()}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'jobs' && (
            <div className="space-y-2.5">
              <div>
                <h3 className="text-sm font-bold text-white">Vice Work & Contracts</h3>
                <p className="text-[11px] text-slate-400">
                  Drive taxis, ferry ships & boats, or accept offers from briefcase NPCs!
                </p>
              </div>

              {hud.activeJob && (
                <div className="rounded-xl border border-emerald-400/45 bg-emerald-950/35 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                    <span>Active: {hud.activeJob.title}</span>
                    <span className="font-mono-num">+${hud.activeJob.reward}</span>
                  </div>
                  <p className="text-xs text-slate-200">{hud.activeJob.objective}</p>
                  <button
                    type="button"
                    onClick={onCancelJob}
                    className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-xs font-semibold text-white cursor-pointer transition-colors"
                  >
                    Cancel Active Job
                  </button>
                </div>
              )}

              <div className="space-y-2">
                {JOB_OFFERS.map((job) => (
                  <div
                    key={job.kind}
                    className="rounded-xl border border-white/10 bg-slate-900/80 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                        {job.kind === 'delivery' ? (
                          <Package size={13} className="text-amber-400 shrink-0" />
                        ) : job.kind === 'taxi' ? (
                          <Car size={13} className="text-sky-400 shrink-0" />
                        ) : (
                          <Anchor size={13} className="text-cyan-400 shrink-0" />
                        )}
                        <span className="truncate">{job.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {job.subtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onStartJob(job.kind);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs font-mono-num whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      +${job.reward}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Phone App Navigation Bar */}
        <div className="grid grid-cols-6 border-t border-white/10 bg-slate-900/95">
          {(
            [
              { id: 'home', label: 'Home', Icon: Home },
              { id: 'powers', label: 'Hero', Icon: Zap },
              { id: 'showroom', label: 'Lots', Icon: Store },
              { id: 'camera', label: 'Cam', Icon: Camera },
              { id: 'guns', label: 'Guns', Icon: Crosshair },
              { id: 'jobs', label: 'Jobs', Icon: Briefcase },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`py-2 flex flex-col items-center gap-0.5 text-[10px] font-semibold cursor-pointer transition-colors ${
                tab === id ? 'text-sky-400 bg-slate-800/70' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
