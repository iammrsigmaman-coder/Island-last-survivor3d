import React, { useRef, useState } from 'react';
import { ArrowUp, Hand, Zap } from 'lucide-react';
import { playUiSound } from './uiSound';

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
}) => {
  const padRef = useRef<HTMLDivElement>(null);
  const lookRef = useRef<{ id: number | null; x: number; y: number }>({ id: null, x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

  if (!visible) return null;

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

  const handleStickStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    updateStick(e.touches[0]);
  };

  const handleStickMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    updateStick(e.touches[0]);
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
      {/* Right half touch camera drag area */}
      <div
        className="absolute top-20 right-0 bottom-40 w-1/2 pointer-events-auto touch-pad"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        aria-label="Touch camera area"
      />

      {/* Left carved ocean-brass virtual thumbstick */}
      <div
        ref={padRef}
        className="absolute left-4 bottom-20 w-[116px] h-[116px] rounded-full border-2 border-[#C9A875]/75 bg-[rgba(18,59,80,0.48)] shadow-[inset_0_4px_12px_rgba(4,16,24,0.65),0_4px_12px_rgba(4,12,18,0.45)] pointer-events-auto touch-pad flex items-center justify-center"
        onTouchStart={handleStickStart}
        onTouchMove={handleStickMove}
        onTouchEnd={handleStickEnd}
        onTouchCancel={handleStickEnd}
        aria-label="Movement joystick"
      >
        <div className="w-[74px] h-[74px] rounded-full border border-dashed border-[#E6CF9D]/35 pointer-events-none" />
        <div
          className="absolute w-12 h-12 rounded-full border-2 border-[#fff0c2] shadow-[0_3px_0_#70462C,0_6px_12px_rgba(0,0,0,0.45)]"
          style={{
            background: 'linear-gradient(180deg, #F9D77A 0%, #E0A230 100%)',
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right thumb tactile action buttons (all >= 48px) */}
      <div className="absolute right-4 bottom-20 flex items-center gap-2.5 pointer-events-auto">
        <button
          type="button"
          onTouchStart={() => {
            setSprinting(true);
            onSprint(true);
            playUiSound('click');
          }}
          onTouchEnd={() => {
            setSprinting(false);
            onSprint(false);
          }}
          aria-label="Sprint"
          className={`adv-btn adv-btn-round w-12 h-12 p-0 ${
            sprinting ? 'adv-btn-gold' : 'adv-btn-wood'
          }`}
        >
          <Zap size={19} />
        </button>

        <button
          type="button"
          onClick={() => {
            playUiSound('click');
            onJump();
          }}
          aria-label="Jump"
          className="adv-btn adv-btn-round adv-btn-teal w-13 h-13 p-0"
        >
          <ArrowUp size={22} />
        </button>

        <button
          type="button"
          onClick={() => {
            playUiSound('click');
            onInteract();
          }}
          aria-label="Interact"
          className={`adv-btn adv-btn-round w-14 h-14 p-0 ${
            hasInteract ? 'adv-btn-gold' : 'adv-btn-wood'
          }`}
        >
          <Hand size={23} />
        </button>
      </div>
    </div>
  );
};
