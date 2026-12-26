import React, { useState } from 'react';
import { FolderOpen, Play, RotateCcw, Save, Settings, Trash2, X } from 'lucide-react';
import { deleteSaveSlot, SaveSlotSummary } from '../engine/saveSystem';
import { REGION_NAMES } from '../game/terrainMath';
import { GameSettings, GraphicsPreset, HudSnapshot } from '../game/types';

interface ModalWrapperProps {
  title: string;
  onClose?: () => void;
  children: React.ReactNode;
}

const ModalFrame: React.FC<ModalWrapperProps> = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[rgba(8,14,16,0.68)]">
    <div className="w-full max-w-md bg-[rgba(21,26,24,0.97)] border border-[rgba(206,173,108,0.4)] rounded-lg shadow-2xl overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-[rgba(232,224,205,0.14)] bg-[rgba(15,19,18,0.9)]">
        <h2 className="text-sm font-semibold tracking-wide text-[#f5efe2]">{title}</h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="w-7 h-7 rounded flex items-center justify-center text-[#bfb8a8] hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        )}
      </div>
      <div className="p-5">{children}</div>
    </div>
  </div>
);

export const PauseModal: React.FC<{
  onResume: () => void;
  onOpenSaveLoad: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onTitle: () => void;
}> = ({ onResume, onOpenSaveLoad, onOpenSettings, onRestart, onTitle }) => (
  <ModalFrame title="Paused">
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={onResume}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded bg-[#d98d36] text-[#17120c] text-sm font-semibold hover:bg-[#e79c46] cursor-pointer"
      >
        <Play size={15} fill="currentColor" />
        Resume
      </button>
      <button
        type="button"
        onClick={onOpenSaveLoad}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded bg-[rgba(255,255,255,0.08)] text-[#f2ece0] text-sm font-medium hover:bg-[rgba(255,255,255,0.14)] cursor-pointer"
      >
        <Save size={15} />
        Save / Load Game
      </button>
      <button
        type="button"
        onClick={onOpenSettings}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded bg-[rgba(255,255,255,0.08)] text-[#f2ece0] text-sm font-medium hover:bg-[rgba(255,255,255,0.14)] cursor-pointer"
      >
        <Settings size={15} />
        Settings
      </button>
      <button
        type="button"
        onClick={onRestart}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded bg-[rgba(255,255,255,0.06)] text-[#e5ddd0] text-sm font-medium hover:bg-[rgba(255,255,255,0.12)] cursor-pointer"
      >
        <RotateCcw size={15} />
        New Game
      </button>
      <button
        type="button"
        onClick={onTitle}
        className="w-full py-2 text-xs text-[#b8b1a2] hover:text-white cursor-pointer"
      >
        Return to Title Screen
      </button>
    </div>
  </ModalFrame>
);

export const SaveLoadModal: React.FC<{
  canSave: boolean;
  slots: SaveSlotSummary[];
  onSave: (key: string, name: string) => void;
  onLoad: (key: string) => void;
  onRefresh: () => void;
  onClose: () => void;
}> = ({ canSave, slots, onSave, onLoad, onRefresh, onClose }) => {
  const [slotName, setSlotName] = useState('Beach Camp');
  return (
    <ModalFrame title="Save & Load" onClose={onClose}>
      <div className="space-y-4">
        {canSave && (
          <div className="flex gap-2">
            <input
              type="text"
              value={slotName}
              onChange={(e) => setSlotName(e.target.value)}
              placeholder="Save slot name"
              className="flex-1 min-w-0 px-3 py-2 rounded bg-[rgba(12,16,15,0.85)] border border-[rgba(232,224,205,0.2)] text-xs text-[#f2ece0]"
            />
            <button
              type="button"
              onClick={() => onSave(`slot_${Date.now()}`, slotName.trim() || 'Survivor Save')}
              className="px-4 py-2 rounded bg-[#d98d36] text-[#17120c] text-xs font-semibold hover:bg-[#e79c46] cursor-pointer whitespace-nowrap"
            >
              Save New
            </button>
          </div>
        )}

        <div className="space-y-2 max-h-60 overflow-y-auto island-scroll">
          {slots.length === 0 ? (
            <p className="text-xs text-[#a19a8c] py-4 text-center">No saved games found yet.</p>
          ) : (
            slots.map((s) => (
              <div
                key={s.key}
                className="flex items-center justify-between gap-2 p-3 rounded bg-[rgba(12,16,15,0.72)] border border-[rgba(232,224,205,0.14)]"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#f5efe2] truncate">{s.slotName}</div>
                  <div className="text-[11px] text-[#aba495] tabular-nums">
                    Day {s.dayCount} · {REGION_NAMES[s.region]} · {new Date(s.savedAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoad(s.key)}
                    className="px-2.5 py-1.5 rounded bg-[#2ea39c] text-[#0c1d1c] text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <FolderOpen size={12} />
                    Load
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete save ${s.slotName}`}
                    onClick={async () => {
                      await deleteSaveSlot(s.key);
                      onRefresh();
                    }}
                    className="p-1.5 rounded text-[#d97c6c] hover:bg-[rgba(217,93,71,0.18)] cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </ModalFrame>
  );
};

export const SettingsModal: React.FC<{
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}> = ({ settings, onChange, onClose }) => (
  <ModalFrame title="Settings" onClose={onClose}>
    <div className="space-y-4 text-xs">
      <div>
        <label className="block text-[#d8d0c0] font-medium mb-1.5">Graphics Preset</label>
        <div className="grid grid-cols-4 gap-1.5">
          {(['low', 'medium', 'high', 'ultra'] as GraphicsPreset[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChange({ graphicsPreset: p })}
              className={`py-1.5 rounded capitalize font-medium cursor-pointer ${
                settings.graphicsPreset === p
                  ? 'bg-[#d98d36] text-[#17120c]'
                  : 'bg-[rgba(255,255,255,0.08)] text-[#dcd5c5]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <div className="flex justify-between mb-1 text-[#d8d0c0]">
          <span>Master Volume</span>
          <span className="font-mono tabular-nums">{Math.round(settings.masterVolume * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.masterVolume}
          onChange={(e) => onChange({ masterVolume: parseFloat(e.target.value) })}
          className="w-full accent-[#d98d36]"
        />
      </label>

      <label className="block">
        <div className="flex justify-between mb-1 text-[#d8d0c0]">
          <span>Sound Effects</span>
          <span className="font-mono tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.sfxVolume}
          onChange={(e) => onChange({ sfxVolume: parseFloat(e.target.value) })}
          className="w-full accent-[#d98d36]"
        />
      </label>

      <label className="block">
        <div className="flex justify-between mb-1 text-[#d8d0c0]">
          <span>Ambient Ocean & Weather</span>
          <span className="font-mono tabular-nums">{Math.round(settings.ambientVolume * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.ambientVolume}
          onChange={(e) => onChange({ ambientVolume: parseFloat(e.target.value) })}
          className="w-full accent-[#d98d36]"
        />
      </label>

      <label className="block">
        <div className="flex justify-between mb-1 text-[#d8d0c0]">
          <span>Camera Sensitivity</span>
          <span className="font-mono tabular-nums">{settings.mouseSensitivity.toFixed(1)}×</span>
        </div>
        <input
          type="range"
          min={0.4}
          max={2.0}
          step={0.1}
          value={settings.mouseSensitivity}
          onChange={(e) => onChange({ mouseSensitivity: parseFloat(e.target.value) })}
          className="w-full accent-[#d98d36]"
        />
      </label>

      <div className="flex items-center justify-between pt-2 border-t border-[rgba(232,224,205,0.12)]">
        <label className="flex items-center gap-2 text-[#dcd5c5] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.invertY}
            onChange={(e) => onChange({ invertY: e.target.checked })}
            className="accent-[#d98d36]"
          />
          Invert Camera Y
        </label>
        <label className="flex items-center gap-2 text-[#dcd5c5] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.showCompass}
            onChange={(e) => onChange({ showCompass: e.target.checked })}
            className="accent-[#d98d36]"
          />
          Show Compass
        </label>
      </div>
    </div>
  </ModalFrame>
);

export const CreditsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalFrame title="Credits" onClose={onClose}>
    <div className="space-y-3 text-xs text-[#d6cfc0] leading-relaxed">
      <p className="font-semibold text-[#f5efe2]">ISLAND: LAST SURVIVOR</p>
      <p>
        A stylized low-poly 3D open-world tropical survival adventure rendered with Three.js WebGL,
        procedural PBR textures, custom GLSL ocean shaders, and Web Audio synthesis.
      </p>
      <p className="text-[#aba495]">
        All 3D models, textures, ocean shaders, terrain heightfields, wildlife AI, and sound
        effects are generated locally with zero external network dependencies.
      </p>
      <div className="pt-2">
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2 rounded bg-[#d98d36] text-[#17120c] font-semibold cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  </ModalFrame>
);

export const GameOverModal: React.FC<{
  hud: HudSnapshot;
  onRetry: () => void;
  onTitle: () => void;
}> = ({ hud, onRetry, onTitle }) => (
  <ModalFrame title="You Did Not Survive">
    <div className="space-y-4">
      <p className="text-xs text-[#f0a597]">
        Cause: <span className="font-semibold text-[#f5efe2]">{hud.deathReason ?? 'Island hazards'}</span>
      </p>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="p-2.5 rounded bg-[rgba(12,16,15,0.75)] border border-[rgba(232,224,205,0.12)]">
          <div className="text-lg font-mono font-semibold tabular-nums text-[#edd08f]">{hud.dayCount}</div>
          <div className="text-[10px] uppercase text-[#a8a192]">Days</div>
        </div>
        <div className="p-2.5 rounded bg-[rgba(12,16,15,0.75)] border border-[rgba(232,224,205,0.12)]">
          <div className="text-lg font-mono font-semibold tabular-nums text-[#72c4bb]">{hud.discoveredRegions.length}/8</div>
          <div className="text-[10px] uppercase text-[#a8a192]">Regions</div>
        </div>
        <div className="p-2.5 rounded bg-[rgba(12,16,15,0.75)] border border-[rgba(232,224,205,0.12)]">
          <div className="text-lg font-mono font-semibold tabular-nums text-[#f2ece0]">{hud.buildings.length}</div>
          <div className="text-[10px] uppercase text-[#a8a192]">Built</div>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          data-start="true"
          onClick={onRetry}
          className="w-full py-2.5 rounded bg-[#d98d36] text-[#17120c] text-sm font-semibold hover:bg-[#e79c46] cursor-pointer"
        >
          Try Again
        </button>
        <button
          type="button"
          onClick={onTitle}
          className="w-full py-2 text-xs text-[#b8b1a2] hover:text-white cursor-pointer"
        >
          Return to Title
        </button>
      </div>
    </div>
  </ModalFrame>
);
