import React, { useEffect, useRef, useState } from 'react';
import { Check, Flame, Hammer, Wrench } from 'lucide-react';
import { CRAFTING_RECIPES } from '../../game/craftingData';
import { ITEMS } from '../../game/itemsData';
import { canCraftRecipe, countItem } from '../../game/survivalRules';
import { CraftingRecipe, HudSnapshot } from '../../game/types';
import { ItemIcon } from '../ItemIcon';
import { playUiSound } from '../uiSound';

type CraftCategory = 'all' | CraftingRecipe['category'];

const CRAFT_CATEGORIES: Array<{ id: CraftCategory; label: string }> = [
  { id: 'all', label: 'All Recipes' },
  { id: 'tools', label: 'Tools' },
  { id: 'survival', label: 'Survival' },
  { id: 'cooking', label: 'Cooking' },
  { id: 'medical', label: 'Medical' },
  { id: 'equipment', label: 'Equipment' },
  { id: 'advanced', label: 'Advanced' },
];

interface CraftingPanelProps {
  hud: HudSnapshot;
  onCraft: (recipeId: string) => void;
}

export const CraftingPanel: React.FC<CraftingPanelProps> = ({ hud, onCraft }) => {
  const [category, setCategory] = useState<CraftCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(CRAFTING_RECIPES[0]?.id ?? '');
  const [craftingId, setCraftingId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const filtered = CRAFTING_RECIPES.filter((r) => category === 'all' || r.category === category);
  const selectedRecipe =
    filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? CRAFTING_RECIPES[0];

  const handleCraft = (recipe: CraftingRecipe) => {
    if (craftingId) return;
    playUiSound('click');
    setCraftingId(recipe.id);
    timerRef.current = window.setTimeout(() => {
      onCraft(recipe.id);
      setCraftingId(null);
      timerRef.current = null;
    }, 360);
  };

  const outDef = selectedRecipe ? ITEMS[selectedRecipe.outputItemId] : null;
  const selCheck = selectedRecipe
    ? canCraftRecipe(selectedRecipe, hud.inventory, {
        hasWorkbench: hud.hasWorkbenchNearby,
        hasCampfire: Boolean(hud.nearCampfireId),
      })
    : { ok: false, missing: [] };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[180px_1fr_272px] gap-4">
      {/* Left: Category Rail + Crafting Stations */}
      <div className="space-y-3">
        <div className="flex flex-row lg:flex-col flex-wrap gap-1.5">
          {CRAFT_CATEGORIES.map(({ id, label }) => {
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
                className={`adv-btn justify-start px-3 py-2 text-[12px] ${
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

        <div className="rounded-lg border border-[#C9A875]/40 bg-[rgba(10,28,38,0.68)] p-3 space-y-2 text-xs">
          <div className="font-display text-[11px] tracking-[0.06em] text-[#C9A875]">
            Stations Nearby
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[#F6F0DF]">
              <Flame size={14} className={hud.nearCampfireId ? 'text-[#E98254]' : 'text-[#8899a2]'} />
              Campfire
            </span>
            <span
              className={`font-mono font-bold text-[11px] ${
                hud.nearCampfireId ? 'text-[#8ee07b]' : 'text-[#e8957c]'
              }`}
            >
              {hud.nearCampfireId ? 'Ready' : 'Away'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[#F6F0DF]">
              <Wrench
                size={14}
                className={hud.hasWorkbenchNearby ? 'text-[#F4C45B]' : 'text-[#8899a2]'}
              />
              Workbench
            </span>
            <span
              className={`font-mono font-bold text-[11px] ${
                hud.hasWorkbenchNearby ? 'text-[#8ee07b]' : 'text-[#e8957c]'
              }`}
            >
              {hud.hasWorkbenchNearby ? 'Ready' : 'Away'}
            </span>
          </div>
        </div>
      </div>

      {/* Middle: Recipe List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 content-start max-h-[58vh] overflow-y-auto island-scroll pr-1">
        {filtered.map((recipe) => {
          const out = ITEMS[recipe.outputItemId];
          const check = canCraftRecipe(recipe, hud.inventory, {
            hasWorkbench: hud.hasWorkbenchNearby,
            hasCampfire: Boolean(hud.nearCampfireId),
          });
          const active = selectedRecipe?.id === recipe.id;

          return (
            <button
              key={recipe.id}
              type="button"
              onMouseEnter={() => playUiSound('hover')}
              onClick={() => {
                playUiSound('select');
                setSelectedId(recipe.id);
              }}
              className={`text-left p-2.5 flex items-center gap-3 cursor-pointer ${
                active ? 'adv-slot adv-slot-active' : 'adv-slot'
              }`}
            >
              <div className="w-11 h-11 rounded-md shrink-0 bg-[#123B50]/85 border border-[#C9A875]/45 flex items-center justify-center">
                {out && <ItemIcon icon={out.icon} color={out.color} size={26} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-[13px] tracking-[0.045em] text-[#F6F0DF] truncate leading-snug">
                  {out?.name ?? recipe.outputItemId}
                  {recipe.outputQty > 1 ? ` ×${recipe.outputQty}` : ''}
                </div>
                <div className="flex items-center gap-1.5 text-[10.5px] mt-0.5">
                  <span className="capitalize text-[#E6CF9D]/80">{recipe.category}</span>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  {check.ok ? (
                    <span className="inline-flex items-center gap-0.5 font-semibold text-[#8ee07b]">
                      <Check size={11} /> Craftable
                    </span>
                  ) : (
                    <span className="text-[#f0a58f]">Missing items</span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Right: Selected Recipe Workbench Sheet */}
      {selectedRecipe && (
        <div className="adv-parchment p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-col items-center text-center border-b border-[#8a5a32]/30 pb-3">
              <div className="w-16 h-16 rounded-xl bg-[#123B50] border-2 border-[#C9A875] shadow-md flex items-center justify-center mb-2">
                {outDef && <ItemIcon icon={outDef.icon} color={outDef.color} size={38} />}
              </div>
              <h3 className="font-display text-[20px] tracking-[0.045em] text-[#2d1c10] leading-tight">
                {outDef?.name ?? selectedRecipe.outputItemId}
                {selectedRecipe.outputQty > 1 ? ` ×${selectedRecipe.outputQty}` : ''}
              </h3>
              <p className="text-[12px] text-[#4a321d] mt-1 leading-relaxed">
                {selectedRecipe.description}
              </p>
            </div>

            <div>
              <div className="font-display text-[11px] tracking-[0.06em] text-[#70462C] mb-2">
                Required Materials
              </div>
              <div className="space-y-1.5">
                {selectedRecipe.ingredients.map((ing) => {
                  const def = ITEMS[ing.itemId];
                  const have = countItem(hud.inventory, ing.itemId);
                  const ok = have >= ing.quantity;
                  return (
                    <div
                      key={ing.itemId}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#ffffff]/40 border border-[#8a5a32]/25"
                    >
                      <span className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#2d1c10]">
                        {def && <ItemIcon icon={def.icon} color={def.color} size={18} />}
                        {def?.name ?? ing.itemId}
                      </span>
                      <span
                        className={`font-mono text-[12px] font-bold tabular-nums ${
                          ok ? 'text-[#286c36]' : 'text-[#b83f22]'
                        }`}
                      >
                        {have}/{ing.quantity}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {selectedRecipe.requiresWorkbench && !hud.hasWorkbenchNearby && (
              <p className="text-[11.5px] font-semibold text-[#a1461d]">
                Requires a placed Workbench nearby.
              </p>
            )}
            {selectedRecipe.requiresCampfire && !hud.nearCampfireId && (
              <p className="text-[11.5px] font-semibold text-[#a1461d]">
                Stand beside a Campfire to cook this recipe.
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            {craftingId === selectedRecipe.id && (
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-display tracking-[0.06em] text-[#70462C]">
                  <span>Crafting...</span>
                </div>
                <div className="adv-meter-track h-2.5 w-full">
                  <div
                    className="h-full rounded"
                    style={{
                      background: 'linear-gradient(90deg, #E98254 0%, #F4C45B 100%)',
                      animation: 'advCraftProgress 360ms linear forwards',
                    }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={!selCheck.ok || craftingId !== null}
              onClick={() => handleCraft(selectedRecipe)}
              className="adv-btn adv-btn-gold w-full py-3 text-[16px]"
            >
              <Hammer size={17} />
              <span className="pt-[1px]">
                {craftingId === selectedRecipe.id ? 'Crafting...' : 'Craft Item'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
