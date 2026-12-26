import React, { useMemo, useState } from 'react';
import { Award, Check, Compass, Hammer, Home, MapPin, Package, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { EXPLORED_GRID_SIZE, LAKE_CENTER, LAKE_RADIUS, WORLD_RADIUS } from '../game/config';
import { BUILDING_LIST, CRAFTING_RECIPES } from '../game/craftingData';
import { ITEMS } from '../game/itemsData';
import { ACHIEVEMENTS, QUESTS } from '../game/questData';
import {
  canAffordIngredients,
  canCraftRecipe,
  countItem,
  getObjectiveProgress,
} from '../game/survivalRules';
import { groundHeightAt, LANDMARKS } from '../game/terrainMath';
import { BuildingKind, HudSnapshot, ItemCategory } from '../game/types';
import { ActiveJournalTab } from './HudOverlay';
import { ItemIcon } from './ItemIcon';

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
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [swapSource, setSwapSource] = useState<number | null>(null);
  const [invFilter, setInvFilter] = useState<ItemCategory | 'all'>('all');
  const [craftFilter, setCraftFilter] = useState<'all' | 'tools' | 'survival' | 'cooking' | 'equipment' | 'advanced' | 'medical'>('all');
  const [mapZoom, setMapZoom] = useState(1);
  const [markerLabel, setMarkerLabel] = useState('');

  // Precompute simplified SVG terrain dots for the interactive island map once
  const islandPixels = useMemo(() => {
    const pts: Array<{ x: number; y: number; fill: string }> = [];
    const grid = 44;
    const step = (WORLD_RADIUS * 2) / grid;
    for (let gz = 0; gz < grid; gz++) {
      for (let gx = 0; gx < grid; gx++) {
        const wx = -WORLD_RADIUS + (gx + 0.5) * step;
        const wz = -WORLD_RADIUS + (gz + 0.5) * step;
        const h = groundHeightAt(wx, wz);
        if (h < -0.5) continue;
        let fill = '#d9c080'; // sand
        if (h > 14) fill = '#70777d';
        else if (h > 4) fill = '#4d823f';
        else if (h > 2.2) fill = '#7aa14b';
        pts.push({
          x: ((wx + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400,
          y: ((wz + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400,
          fill,
        });
      }
    }
    return pts;
  }, []);

  const nearChest = hud.nearChestId ? hud.buildings.find((b) => b.id === hud.nearChestId) : null;

  const selectedSlotData = selectedSlot !== null ? hud.inventory[selectedSlot] : null;
  const selectedItemDef = selectedSlotData ? ITEMS[selectedSlotData.itemId] : null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 md:p-6 bg-[rgba(8,14,16,0.62)]">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-[rgba(21,26,24,0.97)] border border-[rgba(206,173,108,0.38)] rounded-lg shadow-2xl overflow-hidden">
        {/* Header Tabs */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[rgba(232,224,205,0.14)] bg-[rgba(15,19,18,0.9)]">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'inventory', label: 'Inventory', Icon: Package },
                { id: 'crafting', label: 'Crafting', Icon: Hammer },
                { id: 'building', label: 'Building', Icon: Home },
                { id: 'map', label: 'Island Map', Icon: Compass },
                { id: 'quests', label: 'Quests & Milestones', Icon: Award },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onSwitchTab(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === id
                    ? 'bg-[#d98d36] text-[#17120c]'
                    : 'text-[#d8d0c0] hover:bg-[rgba(255,255,255,0.08)]'
                }`}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close journal"
            className="w-8 h-8 rounded flex items-center justify-center text-[#c9c2b2] hover:text-white hover:bg-[rgba(255,255,255,0.1)] cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto island-scroll p-4">
          {/* INVENTORY */}
          {activeTab === 'inventory' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 space-y-3">
                <div className="flex flex-wrap items-center gap-1">
                  {(['all', 'food', 'water', 'materials', 'tools', 'weapons', 'medical', 'special'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setInvFilter(cat)}
                      className={`px-2.5 py-1 text-[11px] rounded capitalize cursor-pointer ${
                        invFilter === cat
                          ? 'bg-[rgba(217,141,54,0.28)] text-[#f3ce92] border border-[#d98d36]'
                          : 'bg-[rgba(255,255,255,0.05)] text-[#b8b1a2] border border-transparent hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {Array.from({ length: hud.inventorySize }).map((_, idx) => {
                    const slot = hud.inventory[idx];
                    const def = slot ? ITEMS[slot.itemId] : undefined;
                    const matches = invFilter === 'all' || (def && def.category === invFilter);
                    const isSel = selectedSlot === idx;
                    const isSwap = swapSource === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          if (swapSource !== null && swapSource !== idx) {
                            onSwapSlots(swapSource, idx);
                            setSwapSource(null);
                            setSelectedSlot(idx);
                          } else {
                            setSelectedSlot(idx);
                          }
                        }}
                        className={`relative aspect-square rounded border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                          isSwap
                            ? 'border-[#3db5a9] bg-[rgba(46,163,156,0.2)]'
                            : isSel
                            ? 'border-[#e0a24c] bg-[rgba(217,141,54,0.2)]'
                            : 'border-[rgba(232,224,205,0.14)] bg-[rgba(12,16,15,0.68)] hover:border-[rgba(206,173,108,0.45)]'
                        } ${!matches ? 'opacity-30' : ''}`}
                      >
                        {def && (
                          <>
                            <ItemIcon icon={def.icon} color={def.color} size={22} />
                            <span className="mt-1 text-[9px] text-[#d6cfc0] truncate max-w-[90%]">
                              {def.name}
                            </span>
                            {slot && slot.quantity > 1 && (
                              <span className="absolute top-1 right-1.5 text-[10px] font-mono tabular-nums text-[#f5efe2]">
                                {slot.quantity}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Nearby Storage Chest transfer */}
                {nearChest && (
                  <div className="mt-4 pt-3 border-t border-[rgba(232,224,205,0.14)]">
                    <div className="text-xs font-semibold text-[#edd092] mb-2">
                      Nearby Storage Chest ({nearChest.storedItems?.length ?? 0}/16)
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                      {(nearChest.storedItems ?? []).map((st, ci) => {
                        const d = ITEMS[st.itemId];
                        return (
                          <button
                            key={ci}
                            type="button"
                            onClick={() => onWithdrawChest(nearChest.id, ci)}
                            title={`Withdraw ${d?.name ?? st.itemId}`}
                            className="aspect-square rounded border border-[rgba(206,173,108,0.28)] bg-[rgba(12,16,15,0.75)] flex flex-col items-center justify-center hover:border-[#e0a24c] cursor-pointer"
                          >
                            {d && <ItemIcon icon={d.icon} color={d.color} size={18} />}
                            <span className="text-[9px] font-mono text-[#e8e0cf]">×{st.quantity}</span>
                          </button>
                        );
                      })}
                      {(nearChest.storedItems?.length ?? 0) === 0 && (
                        <p className="col-span-4 text-xs text-[#9c9688]">Chest is empty. Select an item and press Store.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Equipment & Item Details */}
              <div className="space-y-4 border-t md:border-t-0 md:border-l border-[rgba(232,224,205,0.14)] pt-4 md:pt-0 md:pl-4">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e0b86c] mb-2">
                    Equipped Gear
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {(
                      [
                        { key: 'hand', label: 'In Hand', val: hud.equipped.hand },
                        { key: 'backpack', label: 'Backpack', val: hud.equipped.backpack },
                        { key: 'clothing', label: 'Clothing', val: hud.equipped.clothing },
                      ] as const
                    ).map((row) => {
                      const d = row.val ? ITEMS[row.val] : null;
                      return (
                        <div
                          key={row.key}
                          className="flex items-center justify-between px-2.5 py-2 rounded bg-[rgba(12,16,15,0.65)] border border-[rgba(232,224,205,0.12)]"
                        >
                          <span className="text-[#a8a192]">{row.label}</span>
                          <span className="text-[#f2ece0] font-medium inline-flex items-center gap-1.5">
                            {d && <ItemIcon icon={d.icon} color={d.color} size={14} />}
                            {d ? d.name : 'None'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-[rgba(232,224,205,0.14)]">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e0b86c] mb-2">
                    Selected Item
                  </h3>
                  {selectedItemDef && selectedSlot !== null && selectedSlotData ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded bg-[rgba(12,16,15,0.75)] border border-[rgba(206,173,108,0.3)] flex items-center justify-center">
                          <ItemIcon icon={selectedItemDef.icon} color={selectedItemDef.color} size={26} />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-[#f5efe2]">{selectedItemDef.name}</div>
                          <div className="text-[11px] text-[#aba495] capitalize">
                            {selectedItemDef.category} · Qty {selectedSlotData.quantity}/{selectedItemDef.maxStack}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-[#cfc8b8] leading-relaxed">{selectedItemDef.description}</p>
                      <div className="flex flex-wrap gap-2">
                        {(selectedItemDef.equipSlot ||
                          selectedItemDef.hungerRestore ||
                          selectedItemDef.thirstRestore ||
                          selectedItemDef.healthRestore) && (
                          <button
                            type="button"
                            onClick={() => onUseSlot(selectedSlot)}
                            className="px-3 py-1.5 text-xs font-semibold rounded bg-[#d98d36] text-[#17120c] hover:bg-[#e79c46] cursor-pointer"
                          >
                            {selectedItemDef.equipSlot ? 'Equip' : 'Use'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSwapSource(selectedSlot)}
                          className="px-3 py-1.5 text-xs font-medium rounded bg-[rgba(255,255,255,0.1)] text-[#f2ece0] hover:bg-[rgba(255,255,255,0.16)] cursor-pointer"
                        >
                          {swapSource === selectedSlot ? 'Pick target slot...' : 'Move'}
                        </button>
                        {nearChest && (
                          <button
                            type="button"
                            onClick={() => {
                              onDepositChest(nearChest.id, selectedSlot);
                              setSelectedSlot(null);
                            }}
                            className="px-3 py-1.5 text-xs font-medium rounded bg-[rgba(46,163,156,0.28)] text-[#c3f2ed] cursor-pointer"
                          >
                            Store
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onDropSlot(selectedSlot);
                            setSelectedSlot(null);
                          }}
                          className="px-3 py-1.5 text-xs font-medium rounded bg-[rgba(217,93,71,0.22)] text-[#f7b5a8] cursor-pointer"
                        >
                          Drop
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#9e9788]">Select any slot to inspect, use, equip, move, or drop.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* CRAFTING */}
          {activeTab === 'crafting' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {(['all', 'tools', 'survival', 'cooking', 'medical', 'equipment', 'advanced'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCraftFilter(cat)}
                      className={`px-2.5 py-1 text-[11px] rounded capitalize cursor-pointer ${
                        craftFilter === cat
                          ? 'bg-[rgba(217,141,54,0.28)] text-[#f3ce92] border border-[#d98d36]'
                          : 'bg-[rgba(255,255,255,0.05)] text-[#b8b1a2] border border-transparent hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="text-[11px] text-[#b8b1a2]">
                  Campfire: <span className={hud.nearCampfireId ? 'text-[#7cd18d]' : 'text-[#c97e6e]'}>{hud.nearCampfireId ? 'Nearby' : 'Away'}</span>
                  {' · '}
                  Workbench: <span className={hud.hasWorkbenchNearby ? 'text-[#7cd18d]' : 'text-[#c97e6e]'}>{hud.hasWorkbenchNearby ? 'Nearby' : 'Away'}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {CRAFTING_RECIPES.filter((r) => craftFilter === 'all' || r.category === craftFilter).map((recipe) => {
                  const out = ITEMS[recipe.outputItemId];
                  const check = canCraftRecipe(recipe, hud.inventory, {
                    hasWorkbench: hud.hasWorkbenchNearby,
                    hasCampfire: Boolean(hud.nearCampfireId),
                  });
                  return (
                    <div
                      key={recipe.id}
                      className="flex items-start justify-between gap-3 p-3 rounded border border-[rgba(232,224,205,0.14)] bg-[rgba(14,18,17,0.75)]"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded shrink-0 bg-[rgba(25,31,29,0.9)] border border-[rgba(206,173,108,0.25)] flex items-center justify-center">
                          {out && <ItemIcon icon={out.icon} color={out.color} size={20} />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#f5efe2]">
                            {out?.name ?? recipe.outputItemId}
                            {recipe.outputQty > 1 ? ` ×${recipe.outputQty}` : ''}
                          </div>
                          <div className="text-[11px] text-[#a8a192]">{recipe.description}</div>
                          <div className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] font-mono">
                            {recipe.ingredients.map((ing) => {
                              const have = countItem(hud.inventory, ing.itemId);
                              const ok = have >= ing.quantity;
                              return (
                                <span key={ing.itemId} className={ok ? 'text-[#84cc76]' : 'text-[#e07965]'}>
                                  {ITEMS[ing.itemId]?.name ?? ing.itemId}: {have}/{ing.quantity}
                                </span>
                              );
                            })}
                          </div>
                          {recipe.requiresWorkbench && !hud.hasWorkbenchNearby && (
                            <div className="mt-1 text-[10px] text-[#e0b86c]">Needs Workbench nearby</div>
                          )}
                          {recipe.requiresCampfire && !hud.nearCampfireId && (
                            <div className="mt-1 text-[10px] text-[#e0b86c]">Needs Campfire nearby</div>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!check.ok}
                        onClick={() => onCraft(recipe.id)}
                        className="shrink-0 px-3 py-1.5 text-xs font-semibold rounded bg-[#d98d36] text-[#17120c] hover:bg-[#e79c46] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        Craft
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* BUILDING */}
          {activeTab === 'building' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {BUILDING_LIST.map((b) => {
                  const afford = canAffordIngredients(hud.inventory, b.cost);
                  return (
                    <div
                      key={b.kind}
                      className="flex flex-col justify-between p-3 rounded border border-[rgba(232,224,205,0.14)] bg-[rgba(14,18,17,0.75)] gap-2.5"
                    >
                      <div>
                        <div className="text-xs font-semibold text-[#f5efe2]">{b.name}</div>
                        <p className="text-[11px] text-[#a8a192] mt-0.5">{b.description}</p>
                        <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] font-mono">
                          {b.cost.map((c) => {
                            const have = countItem(hud.inventory, c.itemId);
                            return (
                              <span key={c.itemId} className={have >= c.quantity ? 'text-[#84cc76]' : 'text-[#e07965]'}>
                                {ITEMS[c.itemId]?.name ?? c.itemId}: {have}/{c.quantity}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!afford}
                        onClick={() => {
                          onStartBuild(b.kind);
                          onClose();
                        }}
                        className="w-full py-1.5 text-xs font-semibold rounded bg-[#2ea39c] text-[#0c1d1c] hover:bg-[#3cb5ae] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                      >
                        Place {b.name}
                      </button>
                    </div>
                  );
                })}
              </div>

              {hud.buildings.length > 0 && (
                <div className="pt-3 border-t border-[rgba(232,224,205,0.14)]">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e0b86c] mb-2">
                    Built Structures ({hud.buildings.length})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {hud.buildings.map((pb) => (
                      <div
                        key={pb.id}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[rgba(14,18,17,0.8)] border border-[rgba(232,224,205,0.14)] text-xs text-[#e8e1d1]"
                      >
                        <span className="capitalize">{pb.kind.replace('_', ' ')}</span>
                        <button
                          type="button"
                          onClick={() => onRemoveBuilding(pb.id)}
                          aria-label={`Dismantle ${pb.kind}`}
                          className="text-[#d97c6c] hover:text-[#f29585] cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* INTERACTIVE ISLAND MAP */}
          {activeTab === 'map' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
              <div className="md:col-span-2 relative rounded border border-[rgba(206,173,108,0.3)] bg-[#0f3d59] overflow-hidden aspect-square max-h-[480px] mx-auto w-full">
                <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setMapZoom((z) => Math.min(2.2, +(z + 0.25).toFixed(2)))}
                    aria-label="Zoom in map"
                    className="w-8 h-8 rounded bg-[rgba(18,24,22,0.9)] border border-[rgba(232,224,205,0.2)] flex items-center justify-center text-[#f2ece0] cursor-pointer"
                  >
                    <ZoomIn size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}
                    aria-label="Zoom out map"
                    className="w-8 h-8 rounded bg-[rgba(18,24,22,0.9)] border border-[rgba(232,224,205,0.2)] flex items-center justify-center text-[#f2ece0] cursor-pointer"
                  >
                    <ZoomOut size={15} />
                  </button>
                </div>

                <svg
                  viewBox="0 0 400 400"
                  preserveAspectRatio="xMidYMid slice"
                  className="w-full h-full transition-transform duration-150"
                  style={{ transform: `scale(${mapZoom})` }}
                >
                  {/* Ocean backdrop */}
                  <rect width="400" height="400" fill="#0f415e" />

                  {/* Real terrain footprint pixels */}
                  {islandPixels.map((pt, i) => (
                    <rect key={i} x={pt.x - 5.2} y={pt.y - 5.2} width={10.4} height={10.4} shapeRendering="crispEdges" fill={pt.fill} />
                  ))}

                  {/* Freshwater lake circle */}
                  <circle
                    cx={((LAKE_CENTER.x + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400}
                    cy={((LAKE_CENTER.z + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400}
                    r={(LAKE_RADIUS / (WORLD_RADIUS * 2)) * 400}
                    fill="#34b3b8"
                  />

                  {/* Fog of war overlay for unexplored cells */}
                  {Array.from({ length: EXPLORED_GRID_SIZE * EXPLORED_GRID_SIZE }).map((_, idx) => {
                    if (hud.exploredGrid[idx]) return null;
                    const gx = idx % EXPLORED_GRID_SIZE;
                    const gz = Math.floor(idx / EXPLORED_GRID_SIZE);
                    const cell = 400 / EXPLORED_GRID_SIZE;
                    return (
                      <rect
                        key={idx}
                        x={gx * cell - 0.3}
                        y={gz * cell - 0.3}
                        width={cell + 0.8}
                        height={cell + 0.8}
                        shapeRendering="crispEdges"
                        fill="rgba(16, 28, 34, 0.88)"
                      />
                    );
                  })}

                  {/* Discovered Landmarks */}
                  {LANDMARKS.filter((lm) => hud.discoveredRegions.includes(lm.id)).map((lm) => {
                    const lx = ((lm.x + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400;
                    const ly = ((lm.z + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400;
                    return (
                      <g key={lm.id}>
                        <circle cx={lx} cy={ly} r={5} fill="#edd08f" stroke="#18201e" strokeWidth={1.5} />
                        <text
                          x={lx}
                          y={ly - 8}
                          textAnchor="middle"
                          fontSize="9"
                          fill="#f7f1e3"
                          stroke="#111816"
                          strokeWidth="2.5"
                          paintOrder="stroke"
                        >
                          {lm.name}
                        </text>
                      </g>
                    );
                  })}

                  {/* Custom Player Markers */}
                  {hud.markers.map((m) => {
                    const mx = ((m.x + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400;
                    const my = ((m.z + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400;
                    return (
                      <g key={m.id}>
                        <circle cx={mx} cy={my} r={4.5} fill="#4fc7ba" stroke="#111816" strokeWidth={1.5} />
                      </g>
                    );
                  })}

                  {/* Placed Base Buildings */}
                  {hud.buildings.map((b) => {
                    const bx = ((b.x + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400;
                    const by = ((b.z + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400;
                    return <rect key={b.id} x={bx - 2.5} y={by - 2.5} width={5} height={5} fill="#d98d36" />;
                  })}

                  {/* Player Position Arrow */}
                  {(() => {
                    const px = ((hud.playerX + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400;
                    const py = ((hud.playerZ + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400;
                    const deg = (hud.playerYaw * 180) / Math.PI;
                    return (
                      <g transform={`translate(${px}, ${py}) rotate(${180 - deg})`}>
                        <polygon points="0,-8 6,6 0,3 -6,6" fill="#ff5e47" stroke="#ffffff" strokeWidth="1.4" />
                      </g>
                    );
                  })()}
                </svg>
              </div>

              <div className="space-y-4 text-xs">
                <div>
                  <h3 className="font-semibold uppercase tracking-wider text-[#e0b86c] mb-2">
                    Discovered Regions ({hud.discoveredRegions.length}/8)
                  </h3>
                  <div className="space-y-1">
                    {LANDMARKS.map((lm) => {
                      const found = hud.discoveredRegions.includes(lm.id);
                      return (
                        <div
                          key={lm.id}
                          className={`px-2.5 py-1.5 rounded border ${
                            found
                              ? 'bg-[rgba(26,38,34,0.7)] border-[rgba(206,173,108,0.28)] text-[#f2ece0]'
                              : 'bg-[rgba(12,16,15,0.45)] border-[rgba(255,255,255,0.06)] text-[#7f7a6f]'
                          }`}
                        >
                          {found ? lm.name : 'Undiscovered Region'}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-[rgba(232,224,205,0.14)]">
                  <h3 className="font-semibold uppercase tracking-wider text-[#e0b86c] mb-2">
                    Waypoints
                  </h3>
                  <div className="flex gap-1.5 mb-2">
                    <input
                      type="text"
                      value={markerLabel}
                      onChange={(e) => setMarkerLabel(e.target.value)}
                      placeholder="Pin current spot..."
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-[rgba(12,16,15,0.8)] border border-[rgba(232,224,205,0.2)] text-xs text-[#f2ece0]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onAddMarker(markerLabel || hud.regionName);
                        setMarkerLabel('');
                      }}
                      className="px-2.5 py-1.5 rounded bg-[#2ea39c] text-[#0c1d1c] font-semibold cursor-pointer"
                    >
                      <MapPin size={14} />
                    </button>
                  </div>
                  <div className="space-y-1">
                    {hud.markers.map((m) => (
                      <div key={m.id} className="flex items-center justify-between px-2 py-1 rounded bg-[rgba(14,18,17,0.7)]">
                        <span className="text-[#dcebe8] truncate">{m.label}</span>
                        <button
                          type="button"
                          onClick={() => onRemoveMarker(m.id)}
                          aria-label={`Remove marker ${m.label}`}
                          className="text-[#d97c6c] cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* QUESTS & ACHIEVEMENTS */}
          {activeTab === 'quests' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e0b86c] mb-2.5">
                  Survival Progression ({hud.completedQuests.length}/{QUESTS.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {QUESTS.map((q) => {
                    const done = hud.completedQuests.includes(q.id);
                    return (
                      <div
                        key={q.id}
                        className={`p-3 rounded border ${
                          done
                            ? 'bg-[rgba(25,42,28,0.65)] border-[rgba(110,168,92,0.5)]'
                            : 'bg-[rgba(14,18,17,0.78)] border-[rgba(232,224,205,0.14)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#f5efe2]">
                            Stage {q.stage}: {q.title}
                          </span>
                          {done && <Check size={14} className="text-[#84cc76]" />}
                        </div>
                        <p className="text-[11px] text-[#aba495] mt-0.5">{q.summary}</p>
                        <div className="mt-2 space-y-1">
                          {q.objectives.map((o) => {
                            const prog = getObjectiveProgress(o, hud.counters, hud.discoveredRegions);
                            return (
                              <div key={o.id} className="flex items-center justify-between text-[11px]">
                                <span className={prog >= o.required ? 'text-[#84cc76] line-through' : 'text-[#ddd6c7]'}>
                                  {o.label}
                                </span>
                                <span className="font-mono tabular-nums text-[#c7c0b0]">
                                  {prog}/{o.required}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-[rgba(232,224,205,0.14)]">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e0b86c] mb-2.5">
                  Achievements ({hud.unlockedAchievements.length}/{ACHIEVEMENTS.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {ACHIEVEMENTS.map((a) => {
                    const unlocked = hud.unlockedAchievements.includes(a.id);
                    return (
                      <div
                        key={a.id}
                        className={`p-2.5 rounded border ${
                          unlocked
                            ? 'bg-[rgba(54,42,18,0.68)] border-[rgba(224,178,77,0.55)] text-[#fbe9bb]'
                            : 'bg-[rgba(12,16,15,0.5)] border-[rgba(255,255,255,0.08)] text-[#8c877c]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{a.title}</div>
                        <div className="text-[11px] opacity-85 mt-0.5">{a.description}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
