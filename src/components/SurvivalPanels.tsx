import React from 'react';
import { Award, Backpack, Compass, Hammer, Home, X } from 'lucide-react';
import { BuildingKind, HudSnapshot } from '../game/types';
import { ActiveJournalTab } from './HudOverlay';
import { BuildingPanel } from './panels/BuildingPanel';
import { CraftingPanel } from './panels/CraftingPanel';
import { InventoryPanel } from './panels/InventoryPanel';
import { MapPanel } from './panels/MapPanel';
import { QuestJournalPanel } from './panels/QuestJournalPanel';
import { playUiSound } from './uiSound';

interface SurvivalPanelsProps {
  hud: HudSnapshot;
  activeTab: Exclude<ActiveJournalTab, null>;
  onSwitchTab: (tab: Exclude<ActiveJournalTab, null>) => void;
  onClose: () => void;
  onUseSlot: (idx: number) => void;
  onDropSlot: (idx: number) => void;
  onSwapSlots: (from: number, to: number) => void;
  onCraft: (recipeId: string) => void;
  onStartBuild: (kind: BuildingKind) => void;
  onRemoveBuilding: (id: string) => void;
  onDepositChest: (chestId: string, invIdx: number) => void;
  onWithdrawChest: (chestId: string, chestIdx: number) => void;
  onAddMarker: (label: string) => void;
  onRemoveMarker: (id: string) => void;
}

const TABS = [
  { id: 'inventory', label: 'Inventory', Icon: Backpack },
  { id: 'crafting', label: 'Crafting', Icon: Hammer },
  { id: 'building', label: 'Building', Icon: Home },
  { id: 'map', label: 'Island Map', Icon: Compass },
  { id: 'quests', label: 'Journal', Icon: Award },
] as const;

export const SurvivalPanels: React.FC<SurvivalPanelsProps> = ({
  hud,
  activeTab,
  onSwitchTab,
  onClose,
  onUseSlot,
  onDropSlot,
  onSwapSlots,
  onCraft,
  onStartBuild,
  onRemoveBuilding,
  onDepositChest,
  onWithdrawChest,
  onAddMarker,
  onRemoveMarker,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-[rgba(7,20,28,0.68)]">
      <div className="adv-panel adv-corner-rivets adv-animate-panel w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Carved Wood Header Tab Rail */}
        <div className="adv-wood-bar rounded-none rounded-t-[8px] border-x-0 border-t-0 flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto island-scroll pb-0.5 sm:pb-0">
            {TABS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onMouseEnter={() => playUiSound('hover')}
                  onClick={() => {
                    playUiSound('select');
                    onSwitchTab(id);
                  }}
                  className={`adv-btn px-3 sm:px-3.5 py-2 text-[12px] sm:text-[13px] shrink-0 ${
                    active
                      ? 'adv-btn-gold'
                      : 'bg-[rgba(12,38,52,0.7)] text-[#E6CF9D] border border-[#C9A875]/35 hover:border-[#F4C45B]/75'
                  }`}
                >
                  <Icon size={15} />
                  <span className="pt-[1px]">{label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              playUiSound('close');
              onClose();
            }}
            aria-label="Close journal"
            className="adv-btn adv-btn-coral w-9 h-9 p-0 shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Active Screen Body */}
        <div className="flex-1 overflow-y-auto island-scroll p-3.5 sm:p-5">
          {activeTab === 'inventory' && (
            <InventoryPanel
              hud={hud}
              onUseSlot={onUseSlot}
              onDropSlot={onDropSlot}
              onSwapSlots={onSwapSlots}
              onDepositChest={onDepositChest}
              onWithdrawChest={onWithdrawChest}
            />
          )}

          {activeTab === 'crafting' && <CraftingPanel hud={hud} onCraft={onCraft} />}

          {activeTab === 'building' && (
            <BuildingPanel
              hud={hud}
              onStartBuild={onStartBuild}
              onRemoveBuilding={onRemoveBuilding}
              onClose={onClose}
            />
          )}

          {activeTab === 'map' && (
            <MapPanel
              hud={hud}
              onAddMarker={onAddMarker}
              onRemoveMarker={onRemoveMarker}
            />
          )}

          {activeTab === 'quests' && <QuestJournalPanel hud={hud} />}
        </div>
      </div>
    </div>
  );
};
