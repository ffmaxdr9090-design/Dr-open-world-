import { useRef, useState } from 'react';

interface VirtualJoystickProps {
  onChange: (x: number, y: number) => void;
  label?: string;
}

export function VirtualJoystick({ onChange, label = 'Move' }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxRadius = Math.max(28, rect.width * 0.34);
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    setKnobOffset({ x: dx, y: dy });
    // Invert Y so pushing UP produces +1 (forward)
    onChange(dx / maxRadius, -dy / maxRadius);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onChange(0, 0);
  };

  return (
    <div className="flex flex-col items-center gap-1 select-none touch-none">
      <div
        ref={baseRef}
        role="application"
        aria-label="Movement joystick"
        onPointerDown={(e) => {
          e.stopPropagation();
          activePointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          e.stopPropagation();
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          e.stopPropagation();
          resetStick();
        }}
        onPointerCancel={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          resetStick();
        }}
        className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#0b101d]/85 border border-white/20 shadow-xl flex items-center justify-center cursor-grab active:cursor-grabbing"
      >
        {/* Subtle cardinal direction ticks */}
        <span className="pointer-events-none absolute top-1.5 sm:top-2 text-[10px] font-semibold text-slate-400">
          ▲
        </span>
        <span className="pointer-events-none absolute bottom-1.5 sm:bottom-2 text-[10px] font-semibold text-slate-400">
          ▼
        </span>
        <span className="pointer-events-none absolute left-2 sm:left-2.5 text-[10px] font-semibold text-slate-400">
          ◀
        </span>
        <span className="pointer-events-none absolute right-2 sm:right-2.5 text-[10px] font-semibold text-slate-400">
          ▶
        </span>

        {/* Inner analog ring */}
        <div className="pointer-events-none w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-white/10" />

        {/* Thumb knob */}
        <div
          className="pointer-events-none absolute w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-100 border-2 border-amber-400 shadow-md"
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        />
      </div>
      <span className="text-[11px] font-medium text-slate-300/90">{label}</span>
    </div>
  );
}
