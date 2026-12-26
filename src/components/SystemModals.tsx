import React, { useState } from 'react';
import {
  Accessibility,
  FolderOpen,
  Gamepad2,
  Home,
  Monitor,
  Play,
  RotateCcw,
  Save,
  Settings,
  SlidersHorizontal,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { deleteSaveSlot, SaveSlotSummary } from '../engine/saveSystem';
import { REGION_NAMES } from '../game/terrainMath';
import { GameSettings, GraphicsPreset, HudSnapshot } from '../game/types';
import { CompassRoseEmblem } from './AdventureIcons';
import { playUiSound } from './uiSound';

interface ModalWrapperProps {
  title: string;
  onClose?: () => void;
  maxWidth?: string;
  blurScrim?: boolean;
  children: React.ReactNode;
}

const ModalFrame: React.FC<ModalWrapperProps> = ({
  title,
  onClose,
  maxWidth = 'max-w-md',
  blurScrim = false,
  children,
}) => (
  <div
    className={`fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-[rgba(7,20,28,0.72)] ${
      blurScrim ? 'backdrop-blur-[3px]' : ''
    }`}
  >
    <div
      className={`adv-panel adv-corner-rivets adv-animate-panel w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}
    >
      <div className="adv-wood-bar rounded-none rounded-t-[8px] border-x-0 border-t-0 flex items-center justify-between px-4 sm:px-5 py-3">
        <h2 className="font-display text-[20px] tracking-[0.06em] text-[#F4C45B] pt-[2px] drop-shadow-[0_2px_0_rgba(24,12,4,0.85)]">
          {title}
        </h2>
        {onClose && (
          <button
            type="button"
            onClick={() => {
              playUiSound('close');
              onClose();
            }}
            aria-label={`Close ${title}`}
            className="adv-btn adv-btn-coral w-8 h-8 p-0"
          >
            <X size={16} />
          </button>
        )}
      </div>
      <div className="p-4 sm:p-5 overflow-y-auto island-scroll">{children}</div>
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
  <ModalFrame title="Paused" maxWidth="max-w-sm" blurScrim>
    <div className="flex flex-col items-center gap-3">
      <div className="mb-1">
        <CompassRoseEmblem size={44} />
      </div>
      <button
        type="button"
        onMouseEnter={() => playUiSound('hover')}
        onClick={() => {
          playUiSound('click');
          onResume();
        }}
        className="adv-btn adv-btn-gold w-full py-3 text-[16px]"
      >
        <Play size={16} fill="currentColor" />
        <span className="pt-[1px]">Resume</span>
      </button>
      <button
        type="button"
        onMouseEnter={() => playUiSound('hover')}
        onClick={() => {
          playUiSound('open');
          onOpenSaveLoad();
        }}
        className="adv-btn adv-btn-teal w-full py-2.5 text-[15px]"
      >
        <Save size={15} />
        <span className="pt-[1px]">Save / Load</span>
      </button>
      <button
        type="button"
        onMouseEnter={() => playUiSound('hover')}
        onClick={() => {
          playUiSound('open');
          onOpenSettings();
        }}
        className="adv-btn adv-btn-wood w-full py-2.5 text-[15px]"
      >
        <Settings size={15} />
        <span className="pt-[1px]">Settings</span>
      </button>
      <button
        type="button"
        onMouseEnter={() => playUiSound('hover')}
        onClick={() => {
          playUiSound('click');
          onRestart();
        }}
        className="adv-btn adv-btn-wood w-full py-2.5 text-[14px]"
      >
        <RotateCcw size={15} />
        <span className="pt-[1px]">New Game</span>
      </button>
      <button
        type="button"
        onMouseEnter={() => playUiSound('hover')}
        onClick={() => {
          playUiSound('close');
          onTitle();
        }}
        className="adv-btn w-full py-2 text-[13px] bg-transparent text-[#E6CF9D] border border-transparent hover:text-white"
      >
        <Home size={14} />
        <span className="pt-[1px]">Main Menu</span>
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
    <ModalFrame title="Save & Load" onClose={onClose} maxWidth="max-w-lg">
      <div className="space-y-4">
        {canSave && (
          <div className="flex gap-2">
            <input
              type="text"
              value={slotName}
              onChange={(e) => setSlotName(e.target.value)}
              placeholder="Expedition name..."
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0b202b] border-2 border-[#C9A875]/55 text-xs text-[#F6F0DF] placeholder:text-[#a69878]"
            />
            <button
              type="button"
              onClick={() => {
                playUiSound('click');
                onSave(`slot_${Date.now()}`, slotName.trim() || 'Survivor Save');
              }}
              className="adv-btn adv-btn-gold px-4 py-2 text-[13px]"
            >
              <Save size={14} />
              <span>Save New</span>
            </button>
          </div>
        )}

        <div className="space-y-2 max-h-64 overflow-y-auto island-scroll pr-1">
          {slots.length === 0 ? (
            <div className="adv-parchment p-5 text-center text-xs text-[#5c432d]">
              No expedition logs saved yet.
            </div>
          ) : (
            slots.map((s) => (
              <div
                key={s.key}
                className="adv-parchment flex items-center justify-between gap-3 p-3"
              >
                <div className="min-w-0">
                  <div className="font-display text-[15px] tracking-[0.045em] text-[#2d1c10] truncate">
                    {s.slotName}
                  </div>
                  <div className="text-[11px] font-medium text-[#5c432d] tabular-nums">
                    Day {s.dayCount} · {REGION_NAMES[s.region]} · {new Date(s.savedAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound('click');
                      onLoad(s.key);
                    }}
                    className="adv-btn adv-btn-teal px-3 py-1.5 text-[12px]"
                  >
                    <FolderOpen size={13} />
                    <span>Load</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete save ${s.slotName}`}
                    onClick={async () => {
                      playUiSound('click');
                      await deleteSaveSlot(s.key);
                      onRefresh();
                    }}
                    className="adv-btn adv-btn-coral p-2"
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

type SettingsSection = 'graphics' | 'audio' | 'controls' | 'gameplay' | 'accessibility';

const SETTINGS_TABS: Array<{ id: SettingsSection; label: string; Icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'graphics', label: 'Graphics', Icon: Monitor },
  { id: 'audio', label: 'Audio', Icon: Volume2 },
  { id: 'controls', label: 'Controls', Icon: Gamepad2 },
  { id: 'gameplay', label: 'Gameplay', Icon: SlidersHorizontal },
  { id: 'accessibility', label: 'Access', Icon: Accessibility },
];

export const SettingsModal: React.FC<{
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}> = ({ settings, onChange, onClose }) => {
  const [section, setSection] = useState<SettingsSection>('graphics');
  const shadowQuality = settings.shadowQuality ?? (settings.graphicsPreset === 'low' ? 'off' : settings.graphicsPreset === 'ultra' ? 'high' : 'soft');
  const resScale = settings.resolutionScale ?? 1;

  return (
    <ModalFrame title="Settings" onClose={onClose} maxWidth="max-w-2xl">
      <div className="space-y-4">
        {/* Section Tabs */}
        <div className="flex flex-wrap gap-1.5 pb-2 border-b border-[#C9A875]/30">
          {SETTINGS_TABS.map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onMouseEnter={() => playUiSound('hover')}
                onClick={() => {
                  playUiSound('select');
                  setSection(id);
                }}
                className={`adv-btn px-2.5 py-1.5 text-[11.5px] ${
                  active
                    ? 'adv-btn-gold'
                    : 'bg-[rgba(10,28,38,0.68)] text-[#E6CF9D] border border-[#C9A875]/35 hover:border-[#F4C45B]/70'
                }`}
              >
                <Icon size={14} />
                <span className="pt-[1px]">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Graphics */}
        {section === 'graphics' && (
          <div className="space-y-4 text-xs">
            <div>
              <div className="font-display text-[13px] tracking-[0.06em] text-[#F4C45B] mb-2">
                Graphics Preset
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(['low', 'medium', 'high', 'ultra'] as GraphicsPreset[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      playUiSound('select');
                      onChange({ graphicsPreset: p });
                    }}
                    className={`adv-btn py-2 text-[12px] capitalize ${
                      settings.graphicsPreset === p ? 'adv-btn-gold' : 'adv-btn-wood'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="font-display text-[13px] tracking-[0.06em] text-[#F4C45B] mb-2">
                Shadow Quality
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['off', 'soft', 'high'] as const).map((sq) => (
                  <button
                    key={sq}
                    type="button"
                    onClick={() => {
                      playUiSound('select');
                      onChange({ shadowQuality: sq });
                    }}
                    className={`adv-btn py-2 text-[12px] capitalize ${
                      shadowQuality === sq ? 'adv-btn-teal' : 'adv-btn-wood'
                    }`}
                  >
                    {sq}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-[#F6F0DF]">
                <span className="font-display text-[13px] tracking-[0.055em] text-[#E6CF9D]">
                  Resolution Scaling
                </span>
                <span className="font-mono font-bold tabular-nums text-[#F4C45B]">
                  {Math.round(resScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.25}
                step={0.05}
                value={resScale}
                onChange={(e) => onChange({ resolutionScale: parseFloat(e.target.value) })}
                className="adv-slider w-full"
              />
            </label>
          </div>
        )}

        {/* Audio */}
        {section === 'audio' && (
          <div className="space-y-4 text-xs">
            <label className="block space-y-1.5">
              <div className="flex justify-between">
                <span className="font-display text-[13px] tracking-[0.055em] text-[#E6CF9D]">
                  Master Volume
                </span>
                <span className="font-mono font-bold tabular-nums text-[#F4C45B]">
                  {Math.round(settings.masterVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => onChange({ masterVolume: parseFloat(e.target.value) })}
                className="adv-slider w-full"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between">
                <span className="font-display text-[13px] tracking-[0.055em] text-[#E6CF9D]">
                  Sound Effects
                </span>
                <span className="font-mono font-bold tabular-nums text-[#F4C45B]">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => onChange({ sfxVolume: parseFloat(e.target.value) })}
                className="adv-slider w-full"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between">
                <span className="font-display text-[13px] tracking-[0.055em] text-[#E6CF9D]">
                  Ocean &amp; Weather Ambience
                </span>
                <span className="font-mono font-bold tabular-nums text-[#F4C45B]">
                  {Math.round(settings.ambientVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.ambientVolume}
                onChange={(e) => onChange({ ambientVolume: parseFloat(e.target.value) })}
                className="adv-slider w-full"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg bg-[rgba(10,28,38,0.65)] border border-[#C9A875]/35 cursor-pointer">
              <span className="text-[#F6F0DF] font-medium">UI Click &amp; Hover Sounds</span>
              <input
                type="checkbox"
                checked={settings.uiSoundEnabled !== false}
                onChange={(e) => onChange({ uiSoundEnabled: e.target.checked })}
                className="w-4 h-4 accent-[#F4C45B]"
              />
            </label>
          </div>
        )}

        {/* Controls */}
        {section === 'controls' && (
          <div className="space-y-4 text-xs">
            <label className="block space-y-1.5">
              <div className="flex justify-between">
                <span className="font-display text-[13px] tracking-[0.055em] text-[#E6CF9D]">
                  Camera Sensitivity
                </span>
                <span className="font-mono font-bold tabular-nums text-[#F4C45B]">
                  {settings.mouseSensitivity.toFixed(1)}×
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.1}
                value={settings.mouseSensitivity}
                onChange={(e) => onChange({ mouseSensitivity: parseFloat(e.target.value) })}
                className="adv-slider w-full"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg bg-[rgba(10,28,38,0.65)] border border-[#C9A875]/35 cursor-pointer">
              <span className="text-[#F6F0DF] font-medium">Invert Camera Y-Axis</span>
              <input
                type="checkbox"
                checked={settings.invertY}
                onChange={(e) => onChange({ invertY: e.target.checked })}
                className="w-4 h-4 accent-[#F4C45B]"
              />
            </label>

            <div className="adv-parchment p-3 text-[11.5px] text-[#3d2614] leading-relaxed">
              <span className="font-display tracking-[0.05em]">Keybinds: </span>
              WASD Move · Mouse Drag Look · Shift Sprint · Space Jump · E Interact · 1–8 Hotbar · I Pack · C Craft · B Build · M Map · J Journal · Esc Pause
            </div>
          </div>
        )}

        {/* Gameplay */}
        {section === 'gameplay' && (
          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between p-3 rounded-lg bg-[rgba(10,28,38,0.65)] border border-[#C9A875]/35 cursor-pointer">
              <span className="text-[#F6F0DF] font-medium">Show Compass Rose in HUD</span>
              <input
                type="checkbox"
                checked={settings.showCompass}
                onChange={(e) => {
                  playUiSound('select');
                  onChange({ showCompass: e.target.checked });
                }}
                className="w-4 h-4 accent-[#F4C45B]"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-lg bg-[rgba(10,28,38,0.65)] border border-[#C9A875]/35 cursor-pointer">
              <span className="text-[#F6F0DF] font-medium">Show Controls Hint</span>
              <input
                type="checkbox"
                checked={settings.showControlsHint}
                onChange={(e) => {
                  playUiSound('select');
                  onChange({ showControlsHint: e.target.checked });
                }}
                className="w-4 h-4 accent-[#F4C45B]"
              />
            </label>
          </div>
        )}

        {/* Accessibility */}
        {section === 'accessibility' && (
          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between p-3 rounded-lg bg-[rgba(10,28,38,0.65)] border border-[#C9A875]/35 cursor-pointer">
              <div>
                <div className="text-[#F6F0DF] font-medium">Reduced UI Motion</div>
                <div className="text-[11px] text-[#E6CF9D]/75">
                  Soften transitions and animated pulses across menus.
                </div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(settings.reducedMotion)}
                onChange={(e) => {
                  playUiSound('select');
                  onChange({ reducedMotion: e.target.checked });
                }}
                className="w-4 h-4 accent-[#F4C45B]"
              />
            </label>
          </div>
        )}

        <div className="pt-2 border-t border-[#C9A875]/25 flex justify-end">
          <button
            type="button"
            onClick={() => {
              playUiSound('close');
              onClose();
            }}
            className="adv-btn adv-btn-gold px-6 py-2 text-[14px]"
          >
            Done
          </button>
        </div>
      </div>
    </ModalFrame>
  );
};

export const CreditsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalFrame title="Credits" onClose={onClose} maxWidth="max-w-md">
    <div className="space-y-4">
      <div className="adv-parchment p-4 space-y-2.5 text-[12.5px] text-[#3d2614] leading-relaxed">
        <div className="flex items-center gap-2.5 border-b border-[#8a5a32]/30 pb-2">
          <CompassRoseEmblem size={30} />
          <span className="font-display text-[19px] tracking-[0.06em] text-[#2d1c10]">
            ISLAND: LAST SURVIVOR
          </span>
        </div>
        <p>
          A stylized 3D open-world tropical survival adventure built with Three.js WebGL,
          custom ocean shaders, procedural PBR textures, and Web Audio synthesis.
        </p>
        <p className="text-[11.5px] text-[#5c432d]">
          Character rig, Universal Animation Library, survival tool props, and animated
          terrestrial &amp; marine wildlife models by <strong className="text-[#2d1c10]">Quaternius</strong> (CC0-1.0).
          Coastal &amp; tropical bird models from <strong className="text-[#2d1c10]">Three.js examples</strong> (MIT).
          All 3D assets are bundled locally with zero runtime network dependencies.
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          playUiSound('close');
          onClose();
        }}
        className="adv-btn adv-btn-gold w-full py-2.5 text-[15px]"
      >
        Close
      </button>
    </div>
  </ModalFrame>
);

export const GameOverModal: React.FC<{
  hud: HudSnapshot;
  onRetry: () => void;
  onTitle: () => void;
}> = ({ hud, onRetry, onTitle }) => (
  <ModalFrame title="You Did Not Survive" maxWidth="max-w-sm" blurScrim>
    <div className="space-y-4">
      <div className="adv-parchment p-3.5 text-center space-y-3">
        <p className="text-xs text-[#7a291a] font-semibold">
          Cause: <span className="text-[#2d1c10] font-bold">{hud.deathReason ?? 'Island hazards'}</span>
        </p>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-[#123B50]/10 border border-[#8a5a32]/30 py-2">
            <div className="text-xl font-mono font-bold tabular-nums text-[#70462C]">
              {hud.dayCount}
            </div>
            <div className="font-display text-[11px] tracking-[0.06em] text-[#5c432d]">Days</div>
          </div>
          <div className="rounded-lg bg-[#123B50]/10 border border-[#8a5a32]/30 py-2">
            <div className="text-xl font-mono font-bold tabular-nums text-[#176B68]">
              {hud.discoveredRegions.length}/8
            </div>
            <div className="font-display text-[11px] tracking-[0.06em] text-[#5c432d]">Regions</div>
          </div>
          <div className="rounded-lg bg-[#123B50]/10 border border-[#8a5a32]/30 py-2">
            <div className="text-xl font-mono font-bold tabular-nums text-[#397C49]">
              {hud.buildings.length}
            </div>
            <div className="font-display text-[11px] tracking-[0.06em] text-[#5c432d]">Built</div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          data-start="true"
          onClick={() => {
            playUiSound('click');
            onRetry();
          }}
          className="adv-btn adv-btn-gold w-full py-3 text-[16px]"
        >
          Try Again
        </button>
        <button
          type="button"
          onClick={() => {
            playUiSound('close');
            onTitle();
          }}
          className="adv-btn adv-btn-wood w-full py-2.5 text-[14px]"
        >
          Main Menu
        </button>
      </div>
    </div>
  </ModalFrame>
);
