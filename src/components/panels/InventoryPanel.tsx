import React, { useState } from 'react';
import { Backpack, Hand, Shield, Trash2 } from 'lucide-react';
import { ITEMS } from '../../game/itemsData';
import { HudSnapshot, ItemCategory } from '../../game/types';
import { ItemIcon } from '../ItemIcon';
import { playUiSound } from '../uiSound';

type InvFilter = ItemCategory | 'all' | 'equipment';

const FILTER_TABS: Array<{ id: InvFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'food', label: 'Food' },
  { id: 'water', label: 'Water' },
  { id: 'materials', label: 'Materials' },
  { id: 'tools', label: 'Tools' },
  { id: 'weapons', label: 'Weapons' },
  { id: 'medical', label: 'Medical' },
  { id: 'equipment', label: 'Gear' },
  { id: 'special', label: 'Special' },
];

interface InventoryPanelProps {
  hud: HudSnapshot;
  onUseSlot: (idx: number) => void;
  onDropSlot: (idx: number) => void;
  onSwapSlots: (from: number, to: number) => void;
  onDepositChest: (chestId: string, invIdx: number) => void;
  onWithdrawChest: (chestId: string, chestIdx: number) => void;
}

export const InventoryPanel: React.FC<InventoryPanelProps> = ({
  hud,
  onUseSlot,
  onDropSlot,
  onSwapSlots,
  onDepositChest,
  onWithdrawChest,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<number | null>(() => {
    const first = hud.inventory.findIndex((s) => s !== null);
    return first >= 0 ? first : 0;
  });
  const [swapSource, setSwapSource] = useState<number | null>(null);
  const [invFilter, setInvFilter] = useState<InvFilter>('all');

  const nearChest = hud.nearChestId ? hud.buildings.find((b) => b.id === hud.nearChestId) : null;
  const usedSlots = hud.inventory.slice(0, hud.inventorySize).filter(Boolean).length;
  const capacityPct = Math.round((usedSlots / Math.max(1, hud.inventorySize)) * 100);

  const selectedSlotData = selectedSlot !== null ? hud.inventory[selectedSlot] : null;
  const selectedItemDef = selectedSlotData ? ITEMS[selectedSlotData.itemId] : null;

  const statBadges: string[] = [];
  if (selectedItemDef) {
    if (selectedItemDef.hungerRestore) statBadges.push(`Food +${selectedItemDef.hungerRestore}`);
    if (selectedItemDef.thirstRestore) statBadges.push(`Water +${selectedItemDef.thirstRestore}`);
    if (selectedItemDef.healthRestore) statBadges.push(`HP +${selectedItemDef.healthRestore}`);
    if (selectedItemDef.energyRestore) statBadges.push(`Energy +${selectedItemDef.energyRestore}`);
    if (selectedItemDef.toolPower) statBadges.push(`Power ${selectedItemDef.toolPower}`);
    if (selectedItemDef.armorBonus) statBadges.push(`Armor +${selectedItemDef.armorBonus}`);
    if (selectedItemDef.extraSlots) statBadges.push(`+${selectedItemDef.extraSlots} Slots`);
    if (selectedItemDef.warmthBonus) statBadges.push(`Warmth +${selectedItemDef.warmthBonus}`);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[195px_1fr_258px] gap-4">
      {/* Left: Equipped Gear & Pack Capacity */}
      <div className="space-y-3">
        <div className="rounded-lg border border-[#C9A875]/45 bg-[rgba(10,28,38,0.68)] p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[13px] tracking-[0.06em] text-[#F4C45B]">
              Equipped
            </h3>
            <span className="font-mono text-[11px] font-semibold text-[#E6CF9D] tabular-nums">
              {usedSlots}/{hud.inventorySize}
            </span>
          </div>

          <div className="adv-meter-track h-2.5 w-full">
            <div
              className="adv-meter-fill"
              style={{
                width: `${capacityPct}%`,
                background:
                  capacityPct > 85
                    ? 'linear-gradient(90deg, #b84a2a 0%, #E98254 100%)'
                    : 'linear-gradient(90deg, #397C49 0%, #76A85B 100%)',
              }}
            />
          </div>

          <div className="space-y-2 pt-1">
            {(
              [
                { key: 'hand', label: 'In Hand', val: hud.equipped.hand, Icon: Hand },
                { key: 'backpack', label: 'Backpack', val: hud.equipped.backpack, Icon: Backpack },
                { key: 'clothing', label: 'Clothing', val: hud.equipped.clothing, Icon: Shield },
              ] as const
            ).map(({ key, label, val, Icon }) => {
              const d = val ? ITEMS[val] : null;
              return (
                <div
                  key={key}
                  className="adv-slot flex items-center gap-2.5 px-2.5 py-2"
                >
                  <div className="w-9 h-9 rounded-md bg-[rgba(18,59,80,0.75)] border border-[#C9A875]/40 flex items-center justify-center shrink-0">
                    {d ? (
                      <ItemIcon icon={d.icon} color={d.color} size={22} />
                    ) : (
                      <Icon size={16} className="text-[#E6CF9D]/45" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-display tracking-[0.06em] text-[#C9A875] leading-none">
                      {label}
                    </div>
                    <div className="text-[12px] font-medium text-[#F6F0DF] truncate mt-0.5">
                      {d ? d.name : 'Empty'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Middle: Category Filter Bar + Item Grid + Nearby Chest */}
      <div className="space-y-3 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TABS.map(({ id, label }) => {
            const active = invFilter === id;
            return (
              <button
                key={id}
                type="button"
                onMouseEnter={() => playUiSound('hover')}
                onClick={() => {
                  playUiSound('select');
                  setInvFilter(id);
                }}
                className={`adv-btn px-2 py-1 text-[10.5px] ${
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

        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {Array.from({ length: hud.inventorySize }).map((_, idx) => {
            const slot = hud.inventory[idx];
            const def = slot ? ITEMS[slot.itemId] : undefined;
            const matches =
              invFilter === 'all' ||
              (def &&
                (invFilter === 'equipment'
                  ? Boolean(def.equipSlot)
                  : def.category === invFilter));
            const isSel = selectedSlot === idx;
            const isSwap = swapSource === idx;

            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  if (swapSource !== null && swapSource !== idx) {
                    playUiSound('click');
                    onSwapSlots(swapSource, idx);
                    setSwapSource(null);
                    setSelectedSlot(idx);
                  } else {
                    playUiSound('select');
                    setSelectedSlot(idx);
                  }
                }}
                className={`relative aspect-square p-1.5 flex flex-col items-center justify-center cursor-pointer ${
                  isSwap
                    ? 'adv-slot border-2 border-[#4ec3bd] bg-[#176B68]/45'
                    : isSel
                    ? 'adv-slot adv-slot-active'
                    : 'adv-slot'
                } ${!matches ? 'opacity-25' : ''}`}
              >
                {def && (
                  <>
                    <ItemIcon icon={def.icon} color={def.color} size={28} />
                    <span className="mt-0.5 text-[9.5px] font-medium text-[#F6F0DF] truncate max-w-[96%] leading-tight">
                      {def.name}
                    </span>
                    {slot && slot.quantity > 1 && (
                      <span className="absolute top-1 right-1.5 text-[10px] font-mono font-bold tabular-nums text-[#F4C45B] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                        {slot.quantity}
                      </span>
                    )}
                    {idx < 8 && (
                      <span className="absolute top-1 left-1.5 text-[8.5px] font-mono text-[#E6CF9D]/55">
                        {idx + 1}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>

        {/* Nearby Storage Chest */}
        {nearChest && (
          <div className="rounded-lg border-2 border-[#C9A875]/60 bg-[#3d2415]/75 p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="font-display text-[13px] tracking-[0.055em] text-[#F4C45B]">
                Storage Chest
              </span>
              <span className="font-mono text-[11px] text-[#E6CF9D] tabular-nums">
                {nearChest.storedItems?.length ?? 0}/16
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {(nearChest.storedItems ?? []).map((st, ci) => {
                const d = ITEMS[st.itemId];
                return (
                  <button
                    key={ci}
                    type="button"
                    onClick={() => {
                      playUiSound('click');
                      onWithdrawChest(nearChest.id, ci);
                    }}
                    title={`Take ${d?.name ?? st.itemId}`}
                    className="adv-slot aspect-square flex flex-col items-center justify-center cursor-pointer"
                  >
                    {d && <ItemIcon icon={d.icon} color={d.color} size={20} />}
                    <span className="text-[9px] font-mono font-bold text-[#F6F0DF]">×{st.quantity}</span>
                  </button>
                );
              })}
              {(nearChest.storedItems?.length ?? 0) === 0 && (
                <p className="col-span-4 sm:col-span-8 text-xs text-[#E6CF9D]/80 py-1">
                  Chest is empty. Select an item and press Store to stash it here.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right: Parchment Item Details Card */}
      <div className="adv-parchment p-4 flex flex-col justify-between gap-4">
        {selectedItemDef && selectedSlot !== null && selectedSlotData ? (
          <>
            <div className="space-y-3">
              <div className="flex items-center gap-3 border-b border-[#8a5a32]/30 pb-3">
                <div className="w-14 h-14 rounded-lg bg-[#123B50] border-2 border-[#C9A875] shadow-inner flex items-center justify-center shrink-0">
                  <ItemIcon icon={selectedItemDef.icon} color={selectedItemDef.color} size={34} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-[18px] tracking-[0.045em] text-[#2d1c10] leading-tight">
                    {selectedItemDef.name}
                  </h3>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#70462C] mt-0.5">
                    {selectedItemDef.category} · {selectedSlotData.quantity}/{selectedItemDef.maxStack}
                  </p>
                </div>
              </div>

              <p className="text-[12.5px] text-[#3f2918] leading-relaxed">
                {selectedItemDef.description}
              </p>

              {statBadges.length > 0 && (
                <div className="pt-2 border-t border-[#8a5a32]/25 space-y-1">
                  <div className="font-display text-[11px] tracking-[0.06em] text-[#70462C]">
                    Properties
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] font-mono font-bold text-[#176B68]">
                    {statBadges.map((b) => (
                      <span key={b}>{b}</span>
                    ))}
                  </div>
                </div>
              )}

              {selectedItemDef.unsafeWater && (
                <p className="text-[11.5px] font-semibold text-[#b84a2a]">
                  Murky — boil over a campfire or filter before drinking.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-[#8a5a32]/30">
              {(selectedItemDef.equipSlot ||
                selectedItemDef.hungerRestore ||
                selectedItemDef.thirstRestore ||
                selectedItemDef.healthRestore) && (
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('click');
                    onUseSlot(selectedSlot);
                  }}
                  className="adv-btn adv-btn-gold w-full py-2.5 text-[14px]"
                >
                  <span className="pt-[1px]">
                    {selectedItemDef.equipSlot ? 'Equip Gear' : 'Use Item'}
                  </span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('select');
                    setSwapSource(swapSource === selectedSlot ? null : selectedSlot);
                  }}
                  className={`adv-btn py-2 text-[12px] ${
                    swapSource === selectedSlot ? 'adv-btn-teal' : 'adv-btn-wood'
                  }`}
                >
                  {swapSource === selectedSlot ? 'Pick Slot' : 'Move'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('click');
                    onDropSlot(selectedSlot);
                    setSelectedSlot(null);
                  }}
                  className="adv-btn adv-btn-coral py-2 text-[12px]"
                >
                  <Trash2 size={13} />
                  <span>Drop</span>
                </button>
              </div>

              {nearChest && (
                <button
                  type="button"
                  onClick={() => {
                    playUiSound('click');
                    onDepositChest(nearChest.id, selectedSlot);
                    setSelectedSlot(null);
                  }}
                  className="adv-btn adv-btn-teal w-full py-2 text-[12px]"
                >
                  Store in Chest
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-center py-10 gap-2 text-[#5c432d]">
            <Backpack size={32} className="opacity-40" />
            <p className="font-display text-[15px] tracking-[0.05em]">Empty Slot</p>
            <p className="text-xs max-w-[180px]">
              Select any filled slot to inspect, equip, consume, move, or stash items.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
