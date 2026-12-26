import { RotateCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AssetTestScene } from './components/AssetTestScene';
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
import { playUiSound, registerUiSoundHandler } from './components/uiSound';
import { IslandGameEngine } from './engine/GameEngine';
import { listSaveSlotsSync, loadGameFromSlot } from './engine/saveSystem';
import { HudSnapshot } from './game/types';

export default function App() {
  if (new URLSearchParams(window.location.search).get('testscene') === '1') {
    return <AssetTestScene />;
  }
  return <IslandGameApp />;
}

function IslandGameApp() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<IslandGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveJournalTab>(null);
  const [showSaveLoad, setShowSaveLoad] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCredits, setShowCredits] = useState(false);
  const [muted, setMuted] = useState(false);
  const [saveSlots, setSaveSlots] = useState(() => listSaveSlotsSync());
  const [dismissPortrait, setDismissPortrait] = useState(false);

  const anyModalOpen = Boolean(activeTab || showSaveLoad || showSettings || showCredits);

  const requestLandscapeLock = () => {
    try {
      const orientation = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
      orientation?.lock?.('landscape')?.catch(() => {});
    } catch {
      // Orientation lock unavailable outside fullscreen or desktop browsers
    }
  };

  useEffect(() => {
    requestLandscapeLock();
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new IslandGameEngine(el, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    registerUiSoundHandler((kind) => engine.playUiSound(kind));

    // Support ?autostart=1 for instant gameplay launch & verification
    if (new URLSearchParams(window.location.search).get('autostart') === '1') {
      engine.startNewGame(false);
    }

    return () => {
      registerUiSoundHandler(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setModalOpen(anyModalOpen);
  }, [anyModalOpen]);

  // Keyboard shortcuts for survival journal tabs
  useEffect(() => {
    const toggleTab = (tab: Exclude<ActiveJournalTab, null>) => {
      setActiveTab((prev) => {
        const next = prev === tab ? null : tab;
        playUiSound(next ? 'open' : 'close');
        return next;
      });
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (hud?.phase !== 'playing') return;

      if (e.code === 'KeyI' || e.code === 'Tab') {
        e.preventDefault();
        toggleTab('inventory');
      } else if (e.code === 'KeyC') {
        toggleTab('crafting');
      } else if (e.code === 'KeyB') {
        toggleTab('building');
      } else if (e.code === 'KeyM') {
        toggleTab('map');
      } else if (e.code === 'KeyJ') {
        toggleTab('quests');
      } else if (e.code === 'Escape' && (activeTab || showSaveLoad || showSettings || showCredits)) {
        playUiSound('close');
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
    <div
      data-reduced-motion={hud?.settings.reducedMotion ? '1' : undefined}
      className="relative w-full h-full overflow-hidden bg-[#10242c]"
    >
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
          onContinue={() => {
            requestLandscapeLock();
            void handleContinue();
          }}
          onNewGame={() => {
            requestLandscapeLock();
            engineRef.current?.startNewGame();
          }}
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

      {/* Landscape orientation guide shown on narrow portrait mobile screens */}
      {!dismissPortrait && (
        <div
          className="rotate-landscape-overlay fixed inset-0 z-50 flex-col items-center justify-center p-6 text-center bg-[#0c2634]/95"
          role="dialog"
          aria-label="Rotate device to landscape"
        >
          <div className="adv-panel max-w-xs px-7 py-6 flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-2xl border-2 border-[#F4C45B] bg-[#123B50] flex items-center justify-center shadow-lg">
              <RotateCw className="w-8 h-8 text-[#F4C45B] adv-rotate-phone" />
            </div>
            <h2 className="font-display text-2xl text-[#F4C45B] tracking-wide">
              Rotate to Landscape
            </h2>
            <p className="text-sm text-[#E6CF9D]/90 leading-relaxed">
              ISLAND: LAST SURVIVOR is designed for widescreen landscape play. Turn your device sideways for the best island view.
            </p>
            <button
              type="button"
              onClick={() => setDismissPortrait(true)}
              className="adv-btn adv-btn-wood px-4 py-2 text-sm mt-1"
            >
              Continue Anyway
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
