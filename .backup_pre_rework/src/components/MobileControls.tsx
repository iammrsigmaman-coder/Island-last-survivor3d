import React, { useRef, useState } from 'react';
import { Hand, ArrowUp, Zap } from 'lucide-react';

interface MobileControlsProps {
  visible: boolean;
  hasInteract: boolean;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onJump: () => void;
  onSprint: (s: boolean) => void;
  onInteract: () => void;
  onOpenInventory: () => void;
  onOpenCraft: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  visible,
  hasInteract,
  onMove,
  onLook,
  onJump,
  onSprint,
  onInteract,
  onOpenInventory,
  onOpenCraft,
}) => {
  const padRef = useRef<HTMLDivElement>(null);
  const lookRef = useRef<{ id: number | null; x: number; y: number }>({ id: null, x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

  if (!visible) return null;

  const handleStickStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    updateStick(e.touches[0]);
  };

  const handleStickMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    updateStick(e.touches[0]);
  };

  const updateStick = (touch: React.Touch) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = touch.clientX - cx;
    let dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, -dy / maxR);
  };

  const handleStickEnd = () => {
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleLookStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    lookRef.current = { id: t.identifier, x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent) => {
    const ref = lookRef.current;
    if (ref.id === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === ref.id) {
        onLook(t.clientX - ref.x, t.clientY - ref.y);
        ref.x = t.clientX;
        ref.y = t.clientY;
        break;
      }
    }
  };

  const handleLookEnd = () => {
    lookRef.current.id = null;
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Right half invisible touch camera drag region */}
      <div
        className="absolute top-16 right-0 bottom-36 w-1/2 pointer-events-auto touch-pad"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        aria-label="Touch camera area"
      />

      {/* Left virtual thumbstick */}
      <div
        ref={padRef}
        className="absolute left-5 bottom-20 w-28 h-28 rounded-full border-2 border-[rgba(232,224,205,0.34)] bg-[rgba(18,24,22,0.52)] pointer-events-auto touch-pad flex items-center justify-center"
        onTouchStart={handleStickStart}
        onTouchMove={handleStickMove}
        onTouchEnd={handleStickEnd}
        onTouchCancel={handleStickEnd}
        aria-label="Movement joystick"
      >
        <div
          className="w-12 h-12 rounded-full bg-[rgba(217,141,54,0.88)] border border-[#f5e7c9]/75"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right thumb action buttons */}
      <div className="absolute right-4 bottom-20 flex items-center gap-2.5 pointer-events-auto">
        <button
          type="button"
          onTouchStart={() => {
            setSprinting(true);
            onSprint(true);
          }}
          onTouchEnd={() => {
            setSprinting(false);
            onSprint(false);
          }}
          aria-label="Sprint"
          className={`w-12 h-12 rounded-full border flex items-center justify-center ${
            sprinting
              ? 'bg-[#d98d36] border-[#f6e8c8] text-[#17120c]'
              : 'bg-[rgba(23,28,26,0.86)] border-[rgba(232,224,205,0.28)] text-[#f4efe4]'
          }`}
        >
          <Zap size={18} />
        </button>
        <button
          type="button"
          onClick={onJump}
          aria-label="Jump"
          className="w-12 h-12 rounded-full bg-[rgba(23,28,26,0.86)] border border-[rgba(232,224,205,0.28)] flex items-center justify-center text-[#f4efe4]"
        >
          <ArrowUp size={20} />
        </button>
        <button
          type="button"
          onClick={onInteract}
          aria-label="Interact"
          className={`w-14 h-14 rounded-full border-2 flex items-center justify-center ${
            hasInteract
              ? 'bg-[#d98d36] border-[#f7ebd2] text-[#17120c]'
              : 'bg-[rgba(23,28,26,0.88)] border-[rgba(217,141,54,0.5)] text-[#f4efe4]'
          }`}
        >
          <Hand size={22} />
        </button>
      </div>
    </div>
  );
};
