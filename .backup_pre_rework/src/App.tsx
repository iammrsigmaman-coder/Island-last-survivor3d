import { useEffect, useRef, useState } from 'react';
import { ActiveJournalTab, HudOverlay } from './components/HudOverlay';
import { MobileControls } from './components/MobileControls';
import { SurvivalPanels } from './components/SurvivalPanels';
import {
  CreditsModal,
  GameOverModal,
  PauseModal,
  SaveLoadModal,
  SettingsModal,
} from './components/SystemModals';
import { TitleScreen } from './components/TitleScreen';
import { IslandGameEngine } from './engine/GameEngine';
import { listSaveSlotsSync, loadGameFromSlot } from './engine/saveSystem';
import { HudSnapshot } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<IslandGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveJournalTab>(null);
  const [showSaveLoad, setShowSaveLoad] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCredits, setShowCredits] = useState(false);
  const [muted, setMuted] = useState(false);
  const [saveSlots, setSaveSlots] = useState(() => listSaveSlotsSync());

  const anyModalOpen = Boolean(activeTab || showSaveLoad || showSettings || showCredits);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new IslandGameEngine(el, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;

    // Support ?autostart=1 for instant gameplay launch & verification
    if (new URLSearchParams(window.location.search).get('autostart') === '1') {
      engine.startNewGame(false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setModalOpen(anyModalOpen);
  }, [anyModalOpen]);

  // Keyboard shortcuts for survival journal tabs
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (hud?.phase !== 'playing') return;

      if (e.code === 'KeyI' || e.code === 'Tab') {
        e.preventDefault();
        setActiveTab((t) => (t === 'inventory' ? null : 'inventory'));
      } else if (e.code === 'KeyC') {
        setActiveTab((t) => (t === 'crafting' ? null : 'crafting'));
      } else if (e.code === 'KeyB') {
        setActiveTab((t) => (t === 'building' ? null : 'building'));
      } else if (e.code === 'KeyM') {
        setActiveTab((t) => (t === 'map' ? null : 'map'));
      } else if (e.code === 'KeyJ') {
        setActiveTab((t) => (t === 'quests' ? null : 'quests'));
      } else if (e.code === 'Escape' && (activeTab || showSaveLoad || showSettings || showCredits)) {
        setActiveTab(null);
        setShowSaveLoad(false);
        setShowSettings(false);
        setShowCredits(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud?.phase, activeTab, showSaveLoad, showSettings, showCredits]);

  const handleContinue = async () => {
    const slots = listSaveSlotsSync();
    if (slots.length > 0) {
      const data = await loadGameFromSlot(slots[0].key);
      if (data) {
        engineRef.current?.loadGame(data);
        return;
      }
    }
    engineRef.current?.startNewGame();
  };

  const handleLoadSlot = async (key: string) => {
    const data = await loadGameFromSlot(key);
    if (data) {
      engineRef.current?.loadGame(data);
      setShowSaveLoad(false);
    }
  };

  const refreshSlots = () => setSaveSlots(listSaveSlotsSync());

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#10242c]">
      {/* Isolated WebGL canvas host */}
      <div
        ref={mountRef}
        data-testid="game-canvas-host"
        className="absolute inset-0 w-full h-full"
      />

      {/* Title Screen */}
      {hud?.phase === 'title' && (
        <TitleScreen
          hasSavedGame={hud.hasSavedGame}
          onContinue={handleContinue}
          onNewGame={() => engineRef.current?.startNewGame()}
          onOpenLoad={() => {
            refreshSlots();
            setShowSaveLoad(true);
          }}
          onOpenSettings={() => setShowSettings(true)}
          onOpenCredits={() => setShowCredits(true)}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud?.phase === 'playing' && (
        <>
          <HudOverlay
            hud={hud}
            muted={muted}
            activeTab={activeTab}
            onToggleTab={(tab) => setActiveTab((prev) => (prev === tab ? null : tab))}
            onSelectHotbar={(idx) => engineRef.current?.selectHotbarSlot(idx)}
            onInteract={() => engineRef.current?.performInteract()}
            onToggleMute={() => {
              engineRef.current?.toggleMute();
              setMuted((m) => !m);
            }}
            onPause={() => engineRef.current?.setPaused(true)}
            onConfirmBuild={() => engineRef.current?.confirmBuildPlacement()}
            onRotateBuild={() => engineRef.current?.rotateBuildGhost()}
            onCancelBuild={() => engineRef.current?.cancelBuildMode()}
          />

          <MobileControls
            visible={hud.isMobileLayout && !anyModalOpen}
            hasInteract={Boolean(hud.interaction)}
            onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
            onLook={(dx, dy) => engineRef.current?.rotateCamera(dx, dy)}
            onJump={() => engineRef.current?.triggerJump()}
            onSprint={(s) => engineRef.current?.setTouchSprint(s)}
            onInteract={() => engineRef.current?.performInteract()}
            onOpenInventory={() => setActiveTab('inventory')}
            onOpenCraft={() => setActiveTab('crafting')}
          />
        </>
      )}

      {/* Tabbed Survival Journal Panels */}
      {hud?.phase === 'playing' && activeTab && (
        <SurvivalPanels
          hud={hud}
          activeTab={activeTab}
          onSwitchTab={setActiveTab}
          onClose={() => setActiveTab(null)}
          onUseSlot={(i) => engineRef.current?.useOrEquipSlot(i)}
          onDropSlot={(i) => engineRef.current?.dropSlot(i)}
          onSwapSlots={(a, b) => engineRef.current?.swapSlots(a, b)}
          onCraft={(id) => engineRef.current?.craftRecipe(id)}
          onStartBuild={(kind) => engineRef.current?.enterBuildMode(kind)}
          onRemoveBuilding={(id) => engineRef.current?.removeBuilding(id)}
          onDepositChest={(cid, idx) => engineRef.current?.depositToChest(cid, idx)}
          onWithdrawChest={(cid, cidx) => engineRef.current?.withdrawFromChest(cid, cidx)}
          onAddMarker={(label) => engineRef.current?.addMarker(label)}
          onRemoveMarker={(id) => engineRef.current?.removeMarker(id)}
        />
      )}

      {/* Pause Modal */}
      {hud?.phase === 'paused' && !showSaveLoad && !showSettings && (
        <PauseModal
          onResume={() => engineRef.current?.setPaused(false)}
          onOpenSaveLoad={() => {
            refreshSlots();
            setShowSaveLoad(true);
          }}
          onOpenSettings={() => setShowSettings(true)}
          onRestart={() => engineRef.current?.startNewGame()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Save/Load Modal */}
      {showSaveLoad && hud && (
        <SaveLoadModal
          canSave={hud.phase === 'playing' || hud.phase === 'paused'}
          slots={saveSlots}
          onSave={async (key, name) => {
            await engineRef.current?.saveToSlot(key, name);
            refreshSlots();
          }}
          onLoad={handleLoadSlot}
          onRefresh={refreshSlots}
          onClose={() => setShowSaveLoad(false)}
        />
      )}

      {/* Settings Modal */}
      {showSettings && hud && (
        <SettingsModal
          settings={hud.settings}
          onChange={(patch) => engineRef.current?.updateSettings(patch)}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Credits Modal */}
      {showCredits && <CreditsModal onClose={() => setShowCredits(false)} />}

      {/* Game Over Modal */}
      {hud?.phase === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRetry={() => engineRef.current?.startNewGame()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </div>
  );
}
