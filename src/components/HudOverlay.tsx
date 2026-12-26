import React from 'react';
import {
  Backpack,
  Flame,
  Hammer,
  Home,
  Map as MapIcon,
  Pause,
  RotateCw,
  ScrollText,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ITEMS } from '../game/itemsData';
import { QUESTS } from '../game/questData';
import { formatGameClock, getObjectiveProgress } from '../game/survivalRules';
import { HudSnapshot, WeatherType } from '../game/types';
import {
  CompassRoseEmblem,
  EnergyEmblem,
  HealthEmblem,
  HungerEmblem,
  StaminaEmblem,
  TempEmblem,
  ThirstEmblem,
  WeatherEmblem,
} from './AdventureIcons';
import { ItemIcon } from './ItemIcon';
import { playUiSound } from './uiSound';

export type ActiveJournalTab = 'inventory' | 'crafting' | 'building' | 'map' | 'quests' | null;

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  activeTab: ActiveJournalTab;
  onToggleTab: (tab: Exclude<ActiveJournalTab, null>) => void;
  onSelectHotbar: (idx: number) => void;
  onInteract: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onConfirmBuild: () => void;
  onRotateBuild: () => void;
  onCancelBuild: () => void;
}

const WEATHER_LABELS: Record<WeatherType, string> = {
  sunny: 'Clear',
  cloudy: 'Cloudy',
  rain: 'Rain',
  heavy_rain: 'Heavy Rain',
  fog: 'Sea Fog',
  storm: 'Storm',
};

function VitalMeter({
  label,
  value,
  fillGradient,
  icon,
  warn,
  compact,
}: {
  label: string;
  value: number;
  fillGradient: string;
  icon: React.ReactNode;
  warn?: boolean;
  compact?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={`flex items-center gap-2 ${warn ? 'adv-animate-warn' : ''}`}>
      <span className="w-5 flex justify-center shrink-0">{icon}</span>
      <span
        className={`${compact ? 'w-10 text-[10px]' : 'w-12 text-[11px]'} font-display tracking-[0.055em] text-[#E6CF9D] pt-[1px] shrink-0`}
      >
        {label}
      </span>
      <div className={`adv-meter-track ${compact ? 'w-20 h-2.5' : 'w-28 md:w-32 h-3'} shrink-0`}>
        <div
          className="adv-meter-fill"
          style={{ width: `${pct}%`, background: fillGradient }}
        />
      </div>
      <span className="w-7 text-right text-[11px] font-mono font-semibold tabular-nums text-[#F6F0DF] shrink-0">
        {Math.round(value)}
      </span>
    </div>
  );
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  muted,
  activeTab,
  onToggleTab,
  onSelectHotbar,
  onInteract,
  onToggleMute,
  onPause,
  onConfirmBuild,
  onRotateBuild,
  onCancelBuild,
}) => {
  const activeQuest = QUESTS.find(
    (q) => q.id === hud.activeQuestId && !hud.completedQuests.includes(q.id)
  );
  const headingDeg = (((-hud.cameraYaw * 180) / Math.PI) % 360 + 360) % 360;
  const cardinal =
    headingDeg < 22.5 || headingDeg >= 337.5
      ? 'N'
      : headingDeg < 67.5
      ? 'NE'
      : headingDeg < 112.5
      ? 'E'
      : headingDeg < 157.5
      ? 'SE'
      : headingDeg < 202.5
      ? 'S'
      : headingDeg < 247.5
      ? 'SW'
      : headingDeg < 292.5
      ? 'W'
      : 'NW';

  const lowHp = hud.stats.health < 35;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-3.5 md:p-4">
      {/* Underwater tint */}
      {hud.isUnderwater && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{ background: 'rgba(18, 108, 128, 0.36)' }}
        />
      )}

      {/* Critical Low HP vignette */}
      {lowHp && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 115px rgba(206, 52, 34, ${Math.min(0.68, (35 - hud.stats.health) / 38)})`,
          }}
        />
      )}

      {/* TOP ROW */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Explorer Instrument Bar + Mobile Compact Vitals */}
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          <div className="adv-hud-box px-3 py-2 flex items-center gap-3">
            {hud.settings.showCompass && (
              <div className="hidden sm:flex flex-col items-center shrink-0">
                <CompassRoseEmblem size={34} angleDeg={-headingDeg} />
                <span className="mt-0.5 text-[10px] font-mono font-semibold text-[#F4C45B] leading-none">
                  {cardinal} {Math.round(headingDeg)}°
                </span>
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-display text-[14px] sm:text-[15px] tracking-[0.055em] text-[#F6F0DF] whitespace-nowrap">
                <span className="pt-[1px] truncate max-w-[170px] sm:max-w-none">{hud.regionName}</span>
                {hud.isSheltered && (
                  <span title="Sheltered" className="text-[#76A85B] shrink-0">
                    <Home size={13} />
                  </span>
                )}
                {hud.isNearFire && (
                  <span title="Near Campfire" className="text-[#E98254] shrink-0">
                    <Flame size={13} />
                  </span>
                )}
              </div>

              <div className="mt-0.5 flex items-center gap-2 text-[11px] sm:text-[12px] text-[#E6CF9D] tabular-nums whitespace-nowrap">
                <span className="font-mono font-semibold text-[#F4C45B]">Day {hud.dayCount}</span>
                <span aria-hidden="true" className="opacity-50">·</span>
                <span className="font-mono text-[#F6F0DF]">{formatGameClock(hud.timeOfDay)}</span>
                <span aria-hidden="true" className="opacity-50">·</span>
                <span className="inline-flex items-center gap-1 text-[#F6F0DF]">
                  <WeatherEmblem weather={hud.weather} size={15} />
                  <span className="hidden xs:inline sm:inline">{WEATHER_LABELS[hud.weather]}</span>
                </span>
              </div>
            </div>
          </div>

          {hud.isMobileLayout && (
            <div className="adv-hud-box px-2.5 py-2 space-y-1.5 self-start">
              <VitalMeter
                label="HP"
                value={hud.stats.health}
                fillGradient="linear-gradient(90deg, #b83d2c 0%, #E9624A 100%)"
                icon={<HealthEmblem size={14} />}
                warn={hud.stats.health < 35}
                compact
              />
              <VitalMeter
                label="Food"
                value={hud.stats.hunger}
                fillGradient="linear-gradient(90deg, #c25c30 0%, #E98254 100%)"
                icon={<HungerEmblem size={14} />}
                warn={hud.stats.hunger < 25}
                compact
              />
              <VitalMeter
                label="H2O"
                value={hud.stats.thirst}
                fillGradient="linear-gradient(90deg, #176B68 0%, #3ac4cc 100%)"
                icon={<ThirstEmblem size={14} />}
                warn={hud.stats.thirst < 25}
                compact
              />
            </div>
          )}
        </div>

        {/* Top-Right: Parchment Active Quest Scroll + Utility Buttons */}
        <div className="flex items-start gap-2">
          {activeQuest && !hud.isMobileLayout && (
            <button
              type="button"
              onMouseEnter={() => playUiSound('hover')}
              onClick={() => {
                playUiSound('open');
                onToggleTab('quests');
              }}
              className="adv-parchment text-left px-3.5 py-2.5 pointer-events-auto cursor-pointer hover:brightness-[1.03] active:translate-y-[1px] transition-all max-w-[260px]"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#8a5a32]/30 pb-1">
                <span className="font-display text-[12px] tracking-[0.055em] text-[#5e3819] leading-none pt-[1px]">
                  Stage {activeQuest.stage} · {activeQuest.title}
                </span>
              </div>
              <div className="mt-1.5 space-y-1">
                {activeQuest.objectives.map((o) => {
                  const prog = getObjectiveProgress(o, hud.counters, hud.discoveredRegions);
                  const done = prog >= o.required;
                  return (
                    <div
                      key={o.id}
                      className={`flex items-center justify-between gap-3 text-[11px] font-medium ${
                        done ? 'text-[#2c6638] line-through' : 'text-[#2d1c10]'
                      }`}
                    >
                      <span className="truncate">{o.label}</span>
                      <span className="font-mono font-bold tabular-nums shrink-0 text-[#70462C]">
                        {prog}/{o.required}
                      </span>
                    </div>
                  );
                })}
              </div>
            </button>
          )}

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onMouseEnter={() => playUiSound('hover')}
              onClick={(e) => {
                e.currentTarget.blur();
                playUiSound('click');
                onToggleMute();
              }}
              className="adv-btn adv-btn-wood w-10 h-10 p-0"
            >
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              onMouseEnter={() => playUiSound('hover')}
              onClick={(e) => {
                e.currentTarget.blur();
                playUiSound('open');
                onPause();
              }}
              className="adv-btn adv-btn-wood w-10 h-10 p-0"
            >
              <Pause size={17} />
            </button>
          </div>
        </div>
      </div>

      {/* CENTER-RIGHT: ANIMATED TOAST NOTIFICATIONS */}
      {hud.toasts.length > 0 && (
        <div className="fixed left-3 right-3 top-[186px] md:left-auto md:right-4 md:top-40 flex flex-col items-center md:items-end gap-2 pointer-events-none z-20">
          {hud.toasts.map((t) => {
            const cls =
              t.tone === 'achievement'
                ? 'adv-parchment border-[#c78d24] text-[#3a220d]'
                : t.tone === 'quest'
                ? 'bg-[#176B68] border-[#96cfc6] text-[#F6F0DF]'
                : t.tone === 'warn'
                ? 'bg-[#7a291a] border-[#E98254] text-[#fff2e8]'
                : t.tone === 'gain'
                ? 'bg-[#295934] border-[#76A85B] text-[#f2f9e9]'
                : 'bg-[#123B50] border-[#C9A875] text-[#F6F0DF]';
            return (
              <div
                key={t.id}
                className={`adv-animate-toast px-3.5 py-2 rounded-lg border-2 font-display text-[12px] tracking-[0.05em] leading-snug shadow-lg max-w-xs sm:max-w-sm ${cls}`}
              >
                {t.text}
              </div>
            );
          })}
        </div>
      )}

      {/* CONTEXTUAL INTERACTION / BUILD PLACEMENT / FISHING PLAQUE */}
      <div className="fixed bottom-44 md:bottom-24 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none px-2">
        {hud.buildMode && (
          <div className="adv-wood-bar flex flex-wrap items-center justify-center gap-2 px-3.5 py-2 pointer-events-auto">
            <span className="font-display text-[13px] tracking-[0.055em] text-[#F6F0DF] pt-[1px]">
              Placing {hud.buildMode.replace('_', ' ')} ·{' '}
              <span className={hud.buildValid ? 'text-[#8ee07b]' : 'text-[#ff9275]'}>
                {hud.buildValid ? 'Ready' : 'Blocked'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                playUiSound('click');
                onConfirmBuild();
              }}
              disabled={!hud.buildValid}
              className="adv-btn adv-btn-gold px-3 py-1.5 text-[12px]"
            >
              Place
            </button>
            <button
              type="button"
              onClick={() => {
                playUiSound('select');
                onRotateBuild();
              }}
              className="adv-btn adv-btn-teal px-3 py-1.5 text-[12px]"
            >
              <RotateCw size={13} />
              <span>Rotate R</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playUiSound('close');
                onCancelBuild();
              }}
              className="adv-btn adv-btn-coral px-2.5 py-1.5 text-[12px]"
            >
              <X size={13} />
              <span>Cancel</span>
            </button>
          </div>
        )}

        {!hud.buildMode && hud.interaction && (
          <button
            type="button"
            onMouseEnter={() => playUiSound('hover')}
            onClick={() => {
              playUiSound('click');
              onInteract();
            }}
            className="adv-wood-bar flex items-center gap-2.5 px-4 py-2 pointer-events-auto cursor-pointer hover:brightness-110 active:translate-y-[1px] transition-all whitespace-nowrap"
          >
            <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-1.5 rounded bg-[#F4C45B] border border-[#2d1c10] font-mono text-[12px] font-bold text-[#2b1a0c] shadow-sm">
              {hud.interaction.actionKey}
            </span>
            <span className="font-display text-[14px] tracking-[0.055em] text-[#F6F0DF] pt-[1px]">
              {hud.interaction.label}
            </span>
            {hud.interaction.sublabel && (
              <span className="text-[11px] font-mono text-[#E6CF9D]">{hud.interaction.sublabel}</span>
            )}
          </button>
        )}

        {hud.fishing.active && (
          <div className="adv-hud-box border-[#4fc7ba] font-display text-[13px] tracking-[0.055em] px-4 py-2 text-[#dff9f7] whitespace-nowrap">
            {hud.fishing.phase === 'bite' ? 'Bite! Press E now!' : 'Waiting for a fish to bite...'}
          </div>
        )}
      </div>

      {/* BOTTOM ROW */}
      <div className="flex flex-col md:flex-row items-stretch md:items-end justify-between gap-2.5">
        {/* Bottom-Left: 6 Vitals Panel (Desktop) */}
        {!hud.isMobileLayout && (
          <div className="adv-hud-box px-3.5 py-2.5 pointer-events-auto self-start space-y-1.5">
            <VitalMeter
              label="HP"
              value={hud.stats.health}
              fillGradient="linear-gradient(90deg, #b83d2c 0%, #E9624A 100%)"
              icon={<HealthEmblem size={17} />}
              warn={hud.stats.health < 35}
            />
            <VitalMeter
              label="Food"
              value={hud.stats.hunger}
              fillGradient="linear-gradient(90deg, #c25c30 0%, #E98254 100%)"
              icon={<HungerEmblem size={17} />}
              warn={hud.stats.hunger < 25}
            />
            <VitalMeter
              label="Water"
              value={hud.stats.thirst}
              fillGradient="linear-gradient(90deg, #176B68 0%, #3ac4cc 100%)"
              icon={<ThirstEmblem size={17} />}
              warn={hud.stats.thirst < 25}
            />
            <VitalMeter
              label="Stam"
              value={hud.stats.stamina}
              fillGradient="linear-gradient(90deg, #397C49 0%, #76A85B 100%)"
              icon={<StaminaEmblem size={17} />}
            />
            <VitalMeter
              label="Energy"
              value={hud.stats.energy}
              fillGradient="linear-gradient(90deg, #c78d24 0%, #F4C45B 100%)"
              icon={<EnergyEmblem size={17} />}
            />
            <div className="flex items-center gap-2 pt-0.5">
              <span className="w-5 flex justify-center shrink-0">
                <TempEmblem size={17} cold={hud.stats.temperature < 35} />
              </span>
              <span className="w-12 font-display text-[11px] tracking-[0.055em] text-[#E6CF9D] pt-[1px]">
                Temp
              </span>
              <span
                className={`font-mono text-[12px] font-semibold tabular-nums ${
                  hud.stats.temperature < 35 ? 'text-[#73bee8]' : 'text-[#F6F0DF]'
                }`}
              >
                {hud.stats.temperature.toFixed(1)}°C
              </span>
            </div>
          </div>
        )}

        {/* Bottom-Center: Driftwood 8-Slot Hotbar */}
        {!hud.isMobileLayout && (
          <div className="adv-wood-bar flex items-center gap-1.5 p-2 pointer-events-auto self-center">
            {Array.from({ length: 8 }).map((_, i) => {
              const slot = hud.inventory[i];
              const def = slot ? ITEMS[slot.itemId] : undefined;
              const active = i === hud.activeHotbarIndex;
              return (
                <button
                  key={i}
                  type="button"
                  onMouseEnter={() => playUiSound('hover')}
                  onClick={() => {
                    playUiSound('select');
                    onSelectHotbar(i);
                  }}
                  title={def ? `${def.name} (${i + 1})` : `Slot ${i + 1}`}
                  className={`relative w-12 h-12 flex items-center justify-center cursor-pointer ${
                    active ? 'adv-slot adv-slot-active' : 'adv-slot'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-1.5 text-[9px] font-mono font-bold ${
                      active ? 'text-[#F4C45B]' : 'text-[#E6CF9D]/65'
                    }`}
                  >
                    {i + 1}
                  </span>
                  {def && <ItemIcon icon={def.icon} color={def.color} size={26} />}
                  {slot && slot.quantity > 1 && (
                    <span className="absolute bottom-0.5 right-1.5 text-[10px] font-mono font-bold tabular-nums text-[#F6F0DF] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                      {slot.quantity}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Bottom-Right: Journal Quick-Access Dock */}
        <div className="adv-wood-bar flex items-center gap-1 p-1.5 pointer-events-auto self-end">
          {(
            [
              { id: 'inventory', label: 'Pack', key: 'I', Icon: Backpack },
              { id: 'crafting', label: 'Craft', key: 'C', Icon: Hammer },
              { id: 'building', label: 'Build', key: 'B', Icon: Home },
              { id: 'map', label: 'Map', key: 'M', Icon: MapIcon },
              { id: 'quests', label: 'Journal', key: 'J', Icon: ScrollText },
            ] as const
          ).map(({ id, label, key, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onMouseEnter={() => playUiSound('hover')}
                onClick={() => {
                  playUiSound(active ? 'close' : 'open');
                  onToggleTab(id);
                }}
                aria-label={label}
                className={`adv-btn px-2.5 sm:px-3 py-2 text-[12px] min-h-[40px] ${
                  active
                    ? 'adv-btn-gold'
                    : 'bg-transparent text-[#F6F0DF] border border-transparent hover:bg-[#176B68]/55 hover:border-[#C9A875]/45'
                }`}
              >
                <Icon size={15} />
                <span className="hidden sm:inline pt-[1px]">{label}</span>
                <span
                  className={`hidden lg:inline text-[10px] font-mono ${
                    active ? 'text-[#5c3819]' : 'text-[#E6CF9D]/75'
                  }`}
                >
                  {key}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
