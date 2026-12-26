import React from 'react';
import {
  Backpack,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Compass,
  Droplets,
  Flame,
  Hammer,
  Heart,
  Home,
  Map as MapIcon,
  Pause,
  ScrollText,
  Sun,
  Thermometer,
  Utensils,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ITEMS } from '../game/itemsData';
import { QUESTS } from '../game/questData';
import { formatGameClock, getObjectiveProgress } from '../game/survivalRules';
import { HudSnapshot, WeatherType } from '../game/types';
import { ItemIcon } from './ItemIcon';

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
  fog: 'Coastal Fog',
  storm: 'Storm',
};

function WeatherIcon({ weather }: { weather: WeatherType }) {
  switch (weather) {
    case 'storm':
      return <CloudLightning size={14} className="text-[#f0c05a]" />;
    case 'rain':
    case 'heavy_rain':
      return <CloudRain size={14} className="text-[#7ecce8]" />;
    case 'fog':
      return <CloudFog size={14} className="text-[#c6d6db]" />;
    case 'cloudy':
      return <Cloud size={14} className="text-[#d6dde0]" />;
    default:
      return <Sun size={14} className="text-[#f5c967]" />;
  }
}

function StatBar({
  label,
  value,
  color,
  icon,
  warn,
}: {
  label: string;
  value: number;
  color: string;
  icon: React.ReactNode;
  warn?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className={`w-4 flex justify-center ${warn ? 'text-[#f2715c]' : 'text-[#e5dcc9]/85'}`}>
        {icon}
      </span>
      <span className="w-12 text-[10px] font-medium tracking-wider uppercase text-[#c7c0b0]">
        {label}
      </span>
      <div className="w-24 md:w-28 h-2 rounded-sm bg-[rgba(12,16,15,0.8)] overflow-hidden border border-[rgba(255,255,255,0.08)]">
        <div
          className="h-full transition-all duration-150"
          style={{ width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: color }}
        />
      </div>
      <span className="w-7 text-right text-[11px] font-mono tabular-nums text-[#f2ece0]">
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
  const activeQuest = QUESTS.find((q) => q.id === hud.activeQuestId && !hud.completedQuests.includes(q.id));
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
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 md:p-4">
      {/* Underwater visual tint */}
      {hud.isUnderwater && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{ background: 'rgba(14, 96, 118, 0.34)' }}
        />
      )}

      {/* Critical Low HP vignette */}
      {lowHp && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 110px rgba(196, 48, 36, ${Math.min(0.65, (35 - hud.stats.health) / 40)})`,
          }}
        />
      )}

      {/* TOP ROW */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Location, Clock, Weather, Compass (+ compact mobile vital bars) */}
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          <div className="bg-[rgba(22,27,25,0.88)] border border-[rgba(206,173,108,0.28)] rounded-md px-3 py-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#f5efe2] whitespace-nowrap">
              <span>{hud.regionName}</span>
              {hud.isSheltered && <span title="Sheltered"><Home size={12} className="text-[#8fc47a]" /></span>}
              {hud.isNearFire && <span title="Near Campfire"><Flame size={12} className="text-[#f59f42]" /></span>}
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#c7c0b0] tabular-nums whitespace-nowrap">
              <span className="font-mono text-[#eed08f]">Day {hud.dayCount}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{formatGameClock(hud.timeOfDay)}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <WeatherIcon weather={hud.weather} />
                {WEATHER_LABELS[hud.weather]}
              </span>
              {hud.settings.showCompass && !hud.isMobileLayout && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[#e8e1d1]">
                    <Compass size={12} />
                    {cardinal} {Math.round(headingDeg)}°
                  </span>
                </>
              )}
            </div>
          </div>

          {hud.isMobileLayout && (
            <div className="bg-[rgba(22,27,25,0.86)] border border-[rgba(206,173,108,0.24)] rounded-md px-2.5 py-1.5 space-y-1 self-start">
              <StatBar label="HP" value={hud.stats.health} color="#d95d47" icon={<Heart size={11} />} warn={hud.stats.health < 35} />
              <StatBar label="Food" value={hud.stats.hunger} color="#d98d36" icon={<Utensils size={11} />} warn={hud.stats.hunger < 25} />
              <StatBar label="Water" value={hud.stats.thirst} color="#35a8ba" icon={<Droplets size={11} />} warn={hud.stats.thirst < 25} />
            </div>
          )}
        </div>

        {/* Top-Right: Compact Active Quest + Utility Icons */}
        <div className="flex items-start gap-2">
          {activeQuest && !hud.isMobileLayout && (
            <button
              type="button"
              onClick={() => onToggleTab('quests')}
              className="text-left bg-[rgba(22,27,25,0.88)] border border-[rgba(206,173,108,0.28)] hover:border-[rgba(217,141,54,0.65)] rounded-md px-3 py-2 pointer-events-auto transition-colors cursor-pointer max-w-[240px]"
            >
              <div className="text-[10px] uppercase tracking-wider text-[#e0b86c] font-semibold">
                Stage {activeQuest.stage} · {activeQuest.title}
              </div>
              <div className="mt-1 space-y-0.5">
                {activeQuest.objectives.map((o) => {
                  const prog = getObjectiveProgress(o, hud.counters, hud.discoveredRegions);
                  const done = prog >= o.required;
                  return (
                    <div
                      key={o.id}
                      className={`flex items-center justify-between gap-2 text-[11px] ${
                        done ? 'text-[#8ac476] line-through' : 'text-[#e5dfd2]'
                      }`}
                    >
                      <span className="truncate">{o.label}</span>
                      <span className="font-mono tabular-nums shrink-0">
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
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 rounded-md bg-[rgba(22,27,25,0.88)] border border-[rgba(232,224,205,0.22)] hover:border-[rgba(217,141,54,0.6)] flex items-center justify-center text-[#f2ece0] cursor-pointer"
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-9 h-9 rounded-md bg-[rgba(22,27,25,0.88)] border border-[rgba(232,224,205,0.22)] hover:border-[rgba(217,141,54,0.6)] flex items-center justify-center text-[#f2ece0] cursor-pointer"
            >
              <Pause size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* CENTER-RIGHT TOAST NOTIFICATIONS */}
      {hud.toasts.length > 0 && (
        <div className="fixed right-4 top-28 md:top-36 flex flex-col items-end gap-1.5 pointer-events-none z-20">
          {hud.toasts.map((t) => (
            <div
              key={t.id}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border shadow-md ${
                t.tone === 'achievement'
                  ? 'bg-[rgba(58,42,16,0.94)] border-[#e0b24d] text-[#fbe7b2]'
                  : t.tone === 'quest'
                  ? 'bg-[rgba(24,48,46,0.94)] border-[#4ab8ad] text-[#c7f2ed]'
                  : t.tone === 'warn'
                  ? 'bg-[rgba(58,24,20,0.94)] border-[#d9614c] text-[#f9ccc3]'
                  : t.tone === 'gain'
                  ? 'bg-[rgba(25,42,26,0.94)] border-[#6ea85c] text-[#d3efc9]'
                  : 'bg-[rgba(22,27,25,0.92)] border-[rgba(232,224,205,0.25)] text-[#f2ece0]'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      )}

      {/* CENTER INTERACTION / BUILD BAR */}
      <div className="flex flex-col items-center gap-2 mb-1">
        {hud.buildMode && (
          <div className="flex items-center gap-2 bg-[rgba(22,27,25,0.94)] border border-[#d98d36] rounded-md px-3 py-2 pointer-events-auto">
            <span className="text-xs font-semibold text-[#f3e6c8]">
              Placing {hud.buildMode.replace('_', ' ')} ·{' '}
              <span className={hud.buildValid ? 'text-[#6ed18f]' : 'text-[#f27c69]'}>
                {hud.buildValid ? 'Valid Ground' : 'Invalid Spot'}
              </span>
            </span>
            <button
              type="button"
              onClick={onConfirmBuild}
              disabled={!hud.buildValid}
              className="px-2.5 py-1 text-xs font-semibold rounded bg-[#d98d36] text-[#17120c] disabled:opacity-40 cursor-pointer"
            >
              Place
            </button>
            <button
              type="button"
              onClick={onRotateBuild}
              className="px-2.5 py-1 text-xs font-medium rounded bg-[rgba(255,255,255,0.12)] text-[#f4efe4] cursor-pointer"
            >
              Rotate [R]
            </button>
            <button
              type="button"
              onClick={onCancelBuild}
              className="px-2.5 py-1 text-xs font-medium rounded bg-[rgba(217,93,71,0.25)] text-[#f5b4a7] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {!hud.buildMode && hud.interaction && (
          <button
            type="button"
            onClick={onInteract}
            className="flex items-center gap-2 bg-[rgba(20,26,24,0.92)] border border-[rgba(217,141,54,0.65)] rounded-md px-3.5 py-1.5 pointer-events-auto cursor-pointer hover:bg-[rgba(32,40,36,0.96)] transition-colors"
          >
            <span className="px-1.5 py-0.5 text-[11px] font-mono font-semibold rounded bg-[#d98d36] text-[#17120c]">
              {hud.interaction.actionKey}
            </span>
            <span className="text-xs font-medium text-[#f5efe2]">{hud.interaction.label}</span>
            {hud.interaction.sublabel && (
              <span className="text-[11px] font-mono text-[#c8c0af]">{hud.interaction.sublabel}</span>
            )}
          </button>
        )}

        {/* Fishing status hint */}
        {hud.fishing.active && (
          <div className="text-xs font-medium px-3 py-1 rounded-md bg-[rgba(18,46,56,0.92)] border border-[#49b3c4] text-[#c7f2f8]">
            {hud.fishing.phase === 'bite' ? 'Bite! Press E now!' : 'Waiting for a fish to bite...'}
          </div>
        )}
      </div>

      {/* BOTTOM ROW: Survival Bars (Desktop) + Hotbar + Quick Journal Buttons */}
      <div className="flex flex-col md:flex-row items-stretch md:items-end justify-between gap-2.5">
        {/* Bottom-Left: 6 Survival Stats (Desktop only; moved to top-left on mobile) */}
        {!hud.isMobileLayout && (
          <div className="bg-[rgba(22,27,25,0.88)] border border-[rgba(206,173,108,0.26)] rounded-md px-3 py-2 pointer-events-auto self-start space-y-1">
            <StatBar
              label="HP"
              value={hud.stats.health}
              color="#d95d47"
              icon={<Heart size={12} />}
              warn={hud.stats.health < 35}
            />
            <StatBar
              label="Food"
              value={hud.stats.hunger}
              color="#d98d36"
              icon={<Utensils size={12} />}
              warn={hud.stats.hunger < 25}
            />
            <StatBar
              label="Water"
              value={hud.stats.thirst}
              color="#35a8ba"
              icon={<Droplets size={12} />}
              warn={hud.stats.thirst < 25}
            />
            <StatBar
              label="Stam"
              value={hud.stats.stamina}
              color="#7ab35d"
              icon={<Zap size={12} />}
            />
            <StatBar
              label="Energy"
              value={hud.stats.energy}
              color="#c7b25d"
              icon={<Sun size={12} />}
            />
            <div className="flex items-center gap-2 pt-0.5 text-[11px] text-[#d5cec0]">
              <span className="w-4 flex justify-center">
                <Thermometer size={12} className={hud.stats.temperature < 35 ? 'text-[#73bee8]' : 'text-[#e3a354]'} />
              </span>
              <span className="w-12 text-[10px] uppercase tracking-wider text-[#c7c0b0]">Temp</span>
              <span className="font-mono tabular-nums text-[#f2ece0]">
                {hud.stats.temperature.toFixed(1)}°C
              </span>
            </div>
          </div>
        )}

        {/* Bottom-Center: Hotbar (8 quick slots) */}
        {!hud.isMobileLayout && (
          <div className="flex items-center gap-1 bg-[rgba(22,27,25,0.9)] border border-[rgba(206,173,108,0.28)] rounded-md p-1.5 pointer-events-auto self-center">
            {Array.from({ length: 8 }).map((_, i) => {
              const slot = hud.inventory[i];
              const def = slot ? ITEMS[slot.itemId] : undefined;
              const active = i === hud.activeHotbarIndex;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onSelectHotbar(i)}
                  title={def ? `${def.name} (${i + 1})` : `Slot ${i + 1}`}
                  className={`relative w-11 h-11 rounded flex items-center justify-center border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[rgba(217,141,54,0.24)] border-[#e0a24c]'
                      : 'bg-[rgba(12,16,15,0.65)] border-[rgba(255,255,255,0.1)] hover:border-[rgba(206,173,108,0.45)]'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 text-[9px] font-mono text-[#a39c8d]">
                    {i + 1}
                  </span>
                  {def && <ItemIcon icon={def.icon} color={def.color} size={20} />}
                  {slot && slot.quantity > 1 && (
                    <span className="absolute bottom-0.5 right-1 text-[10px] font-mono font-semibold tabular-nums text-[#f5efe2]">
                      {slot.quantity}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Bottom-Right: Journal Quick Access Buttons */}
        <div className="flex items-center gap-1 bg-[rgba(22,27,25,0.9)] border border-[rgba(206,173,108,0.28)] rounded-md p-1.5 pointer-events-auto self-end">
          {(
            [
              { id: 'inventory', label: 'Pack', key: 'I', Icon: Backpack },
              { id: 'crafting', label: 'Craft', key: 'C', Icon: Hammer },
              { id: 'building', label: 'Build', key: 'B', Icon: Home },
              { id: 'map', label: 'Map', key: 'M', Icon: MapIcon },
              { id: 'quests', label: 'Quests', key: 'J', Icon: ScrollText },
            ] as const
          ).map(({ id, label, key, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onToggleTab(id)}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#d98d36] text-[#17120c]'
                    : 'text-[#e8e1d1] hover:bg-[rgba(255,255,255,0.08)]'
                }`}
              >
                <Icon size={14} />
                <span className="hidden sm:inline">{label}</span>
                <span className={`hidden lg:inline text-[10px] font-mono ${active ? 'text-[#362614]' : 'text-[#9e9788]'}`}>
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
