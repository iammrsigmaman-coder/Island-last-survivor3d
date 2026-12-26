import React from 'react';
import { Play, FolderOpen, Settings, Info } from 'lucide-react';

interface TitleScreenProps {
  hasSavedGame: boolean;
  onContinue: () => void;
  onNewGame: () => void;
  onOpenLoad: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedGame,
  onContinue,
  onNewGame,
  onOpenLoad,
  onOpenSettings,
  onOpenCredits,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none"
      style={{
        background:
          'linear-gradient(180deg, rgba(10, 22, 28, 0.56) 0%, rgba(10, 22, 28, 0.14) 38%, rgba(10, 22, 28, 0.08) 62%, rgba(10, 22, 28, 0.62) 100%)',
      }}
    >
      {/* Top Calm Negative Space: Custom SVG Title Crest Lockup */}
      <div className="flex flex-col items-center pt-9 md:pt-12 px-6 text-center">
        <svg
          width="64"
          height="32"
          viewBox="0 0 64 32"
          fill="none"
          aria-hidden="true"
          className="mb-2 opacity-95"
        >
          <path d="M8 24H56" stroke="#f0d290" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M32 6L36 16H28L32 6Z"
            fill="#d98d36"
            stroke="#f7eed8"
            strokeWidth="1"
          />
          <path
            d="M16 24C20 18 25 18 28 24M36 24C39 18 44 18 48 24"
            stroke="#f7eed8"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>

        <h1
          className="font-display font-bold tracking-[0.14em] text-[#faf4e8] leading-none"
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(2.8rem, 6.2vw, 5.2rem)',
            textShadow: '0 4px 28px rgba(4, 12, 18, 0.78)',
          }}
        >
          ISLAND
        </h1>
        <p
          className="mt-2 text-xs md:text-sm font-semibold tracking-[0.42em] uppercase text-[#f5d996]"
          style={{ textShadow: '0 2px 14px rgba(4, 12, 18, 0.95), 0 0 6px rgba(4, 12, 18, 0.9)' }}
        >
          Last Survivor
        </p>
      </div>

      {/* Bottom Action Cluster + Inline Control Hint */}
      <div className="flex flex-col items-center pb-8 md:pb-10 px-6 gap-5">
        <div className="flex flex-wrap items-center justify-center gap-3 pointer-events-auto">
          {hasSavedGame && (
            <button
              type="button"
              onClick={onContinue}
              data-start="true"
              className="flex items-center gap-2.5 px-7 py-3 text-sm font-semibold rounded-md bg-[#d98d36] text-[#17120c] hover:bg-[#e79c46] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shadow-lg"
            >
              <Play size={16} fill="currentColor" />
              Continue
            </button>
          )}
          <button
            type="button"
            onClick={onNewGame}
            data-start={hasSavedGame ? undefined : 'true'}
            className={`flex items-center gap-2.5 px-7 py-3 text-sm font-semibold rounded-md active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shadow-lg ${
              hasSavedGame
                ? 'bg-[rgba(22,28,26,0.92)] text-[#f5efe2] border border-[rgba(218,186,120,0.4)] hover:bg-[rgba(34,42,39,0.95)]'
                : 'bg-[#d98d36] text-[#17120c] hover:bg-[#e79c46]'
            }`}
          >
            <Play size={16} fill={hasSavedGame ? 'none' : 'currentColor'} />
            New Game
          </button>
          <button
            type="button"
            onClick={onOpenLoad}
            className="flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-md bg-[rgba(22,28,26,0.9)] text-[#efe8d8] border border-[rgba(232,224,205,0.22)] hover:border-[rgba(218,186,120,0.5)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FolderOpen size={15} />
            Load Game
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-md bg-[rgba(22,28,26,0.9)] text-[#efe8d8] border border-[rgba(232,224,205,0.22)] hover:border-[rgba(218,186,120,0.5)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Settings size={15} />
            Settings
          </button>
          <button
            type="button"
            onClick={onOpenCredits}
            className="flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-md bg-[rgba(22,28,26,0.88)] text-[#d8d1c2] border border-[rgba(232,224,205,0.18)] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Info size={15} />
            Credits
          </button>
        </div>

        <p
          className="text-xs text-[#e9e3d5]/85 tracking-wide text-center"
          style={{ textShadow: '0 1px 6px rgba(0,0,0,0.75)' }}
        >
          WASD Move · Drag Mouse Camera · Shift Sprint · Space Jump · E Interact · I Pack · C Craft · B Build · M Map · Esc Pause
        </p>
      </div>
    </div>
  );
};
