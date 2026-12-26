import React, { useState } from 'react';
import { Hammer, RotateCw, Trash2 } from 'lucide-react';
import { BUILDING_LIST } from '../../game/craftingData';
import { ITEMS } from '../../game/itemsData';
import { canAffordIngredients, countItem } from '../../game/survivalRules';
import { BuildingDef, BuildingKind, HudSnapshot } from '../../game/types';
import { BuildingPreviewArt } from '../AdventureIcons';
import { ItemIcon } from '../ItemIcon';
import { playUiSound } from '../uiSound';

type BuildCategory = 'all' | 'foundations' | 'walls' | 'roofs' | 'storage' | 'survival' | 'lookouts';

const BUILD_CATEGORIES: Array<{ id: BuildCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'foundations', label: 'Foundations' },
  { id: 'walls', label: 'Walls' },
  { id: 'roofs', label: 'Roofs' },
  { id: 'storage', label: 'Storage' },
  { id: 'survival', label: 'Survival' },
  { id: 'lookouts', label: 'Lookouts' },
];

const KIND_TO_CATEGORY: Record<BuildingKind, Exclude<BuildCategory, 'all'>> = {
  floor: 'foundations',
  wall: 'walls',
  door: 'walls',
  fence: 'walls',
  roof: 'roofs',
  chest: 'storage',
  campfire: 'survival',
  shelter: 'survival',
  bed: 'survival',
  workbench: 'survival',
  water_collector: 'survival',
  watchtower: 'lookouts',
};

function getCapabilities(b: BuildingDef): string[] {
  const caps: string[] = [];
  if (b.providesShelter) caps.push('Storm Shelter');
  if (b.providesWarmth) caps.push('Warmth & Light');
  if (b.allowsSleep) caps.push('Rest & Sleep');
  if (b.allowsCooking) caps.push('Cooking Hearth');
  if (b.allowsStorage) caps.push('16-Slot Storage');
  if (b.allowsWorkbench) caps.push('Iron Crafting');
  if (b.collectsWater) caps.push('Collects Rainwater');
  return caps;
}

interface BuildingPanelProps {
  hud: HudSnapshot;
  onStartBuild: (kind: BuildingKind) => void;
  onRemoveBuilding: (id: string) => void;
  onClose: () => void;
}

export const BuildingPanel: React.FC<BuildingPanelProps> = ({
  hud,
  onStartBuild,
  onRemoveBuilding,
  onClose,
}) => {
  const [category, setCategory] = useState<BuildCategory>('all');
  const [selectedKind, setSelectedKind] = useState<BuildingKind>('campfire');

  const filtered = BUILDING_LIST.filter(
    (b) => category === 'all' || KIND_TO_CATEGORY[b.kind] === category
  );
  const selected = filtered.find((b) => b.kind === selectedKind) ?? filtered[0] ?? BUILDING_LIST[0];
  const affordSelected = canAffordIngredients(hud.inventory, selected.cost);
  const caps = getCapabilities(selected);

  return (
    <div className="space-y-4">
      {/* Category tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {BUILD_CATEGORIES.map(({ id, label }) => {
          const active = category === id;
          return (
            <button
              key={id}
              type="button"
              onMouseEnter={() => playUiSound('hover')}
              onClick={() => {
                playUiSound('select');
                setCategory(id);
              }}
              className={`adv-btn px-3 py-1.5 text-[11.5px] ${
                active
                  ? 'adv-btn-gold'
                  : 'bg-[rgba(10,28,38,0.68)] text-[#E6CF9D] border border-[#C9A875]/35 hover:border-[#F4C45B]/70'
              }`}
            >
              <span className="pt-[1px]">{label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-4 items-start">
        {/* Left: Structure Cards + Built Structures */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {filtered.map((b) => {
              const afford = canAffordIngredients(hud.inventory, b.cost);
              const active = selected.kind === b.kind;
              return (
                <button
                  key={b.kind}
                  type="button"
                  onMouseEnter={() => playUiSound('hover')}
                  onClick={() => {
                    playUiSound('select');
                    setSelectedKind(b.kind);
                  }}
                  className={`p-3 flex flex-col items-center text-center gap-1.5 cursor-pointer ${
                    active ? 'adv-slot adv-slot-active' : 'adv-slot'
                  }`}
                >
                  <div className="w-16 h-16 rounded-lg bg-[#EFE0BC]/12 border border-[#C9A875]/30 flex items-center justify-center">
                    <BuildingPreviewArt kind={b.kind} size={58} />
                  </div>
                  <div className="font-display text-[13px] tracking-[0.045em] text-[#F6F0DF] leading-tight">
                    {b.name}
                  </div>
                  <div
                    className={`text-[10.5px] font-semibold ${
                      afford ? 'text-[#8ee07b]' : 'text-[#f0a58f]'
                    }`}
                  >
                    {afford ? 'Ready to build' : 'Need materials'}
                  </div>
                </button>
              );
            })}
          </div>

          {hud.buildings.length > 0 && (
            <div className="rounded-lg border border-[#C9A875]/40 bg-[rgba(10,28,38,0.65)] p-3">
              <h3 className="font-display text-[12px] tracking-[0.06em] text-[#F4C45B] mb-2">
                Placed Structures ({hud.buildings.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {hud.buildings.map((pb) => (
                  <div
                    key={pb.id}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#123B50] border border-[#C9A875]/40 text-xs text-[#F6F0DF]"
                  >
                    <span className="capitalize font-medium">{pb.kind.replace('_', ' ')}</span>
                    <button
                      type="button"
                      onClick={() => {
                        playUiSound('click');
                        onRemoveBuilding(pb.id);
                      }}
                      aria-label={`Dismantle ${pb.kind}`}
                      className="text-[#f0a58f] hover:text-[#ffcfb8] cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Parchment Blueprint Preview Card */}
        <div className="adv-parchment p-4 flex flex-col gap-3.5">
          <div className="flex flex-col items-center text-center border-b border-[#8a5a32]/30 pb-3">
            <div
              className="w-28 h-28 rounded-xl border-2 border-[#8a5a32] flex items-center justify-center mb-2 shadow-inner"
              style={{
                background:
                  'repeating-linear-gradient(0deg, rgba(23,107,104,0.08) 0 1px, transparent 1px 14px), repeating-linear-gradient(90deg, rgba(23,107,104,0.08) 0 1px, transparent 1px 14px), rgba(246,240,223,0.75)',
              }}
            >
              <BuildingPreviewArt kind={selected.kind} size={86} />
            </div>
            <h3 className="font-display text-[20px] tracking-[0.045em] text-[#2d1c10] leading-tight">
              {selected.name}
            </h3>
            <p className="text-[12px] text-[#4a321d] mt-1 leading-relaxed">{selected.description}</p>
          </div>

          {caps.length > 0 && (
            <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[11.5px] font-bold text-[#176B68]">
              {caps.map((c) => (
                <span key={c}>• {c}</span>
              ))}
            </div>
          )}

          <div>
            <div className="font-display text-[11px] tracking-[0.06em] text-[#70462C] mb-1.5">
              Materials Required
            </div>
            <div className="space-y-1.5">
              {selected.cost.map((c) => {
                const def = ITEMS[c.itemId];
                const have = countItem(hud.inventory, c.itemId);
                const ok = have >= c.quantity;
                return (
                  <div
                    key={c.itemId}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#ffffff]/42 border border-[#8a5a32]/25"
                  >
                    <span className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#2d1c10]">
                      {def && <ItemIcon icon={def.icon} color={def.color} size={18} />}
                      {def?.name ?? c.itemId}
                    </span>
                    <span
                      className={`font-mono text-[12px] font-bold tabular-nums ${
                        ok ? 'text-[#286c36]' : 'text-[#b83f22]'
                      }`}
                    >
                      {have}/{c.quantity}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 text-[11px] text-[#5c432d] font-medium">
            <RotateCw size={12} />
            <span>Press R to rotate · Click / Tap to place</span>
          </div>

          <button
            type="button"
            disabled={!affordSelected}
            onClick={() => {
              playUiSound('click');
              onStartBuild(selected.kind);
              onClose();
            }}
            className="adv-btn adv-btn-teal w-full py-3 text-[15px]"
          >
            <Hammer size={16} />
            <span className="pt-[1px]">Place {selected.name}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
