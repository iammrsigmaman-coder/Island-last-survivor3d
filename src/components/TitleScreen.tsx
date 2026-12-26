import React from 'react';
import { FolderOpen, Info, Play, Settings } from 'lucide-react';
import { playUiSound } from './uiSound';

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
  const trigger = (fn: () => void, kind: 'click' | 'open' = 'click') => {
    playUiSound(kind);
    fn();
  };

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none"
      style={{
        background:
          'linear-gradient(180deg, rgba(12, 38, 52, 0.56) 0%, rgba(12, 38, 52, 0.12) 34%, rgba(12, 38, 52, 0.04) 58%, rgba(10, 30, 40, 0.68) 100%)',
      }}
    >
      {/* Top Hero Crest Lockup */}
      <div className="flex flex-col items-center pt-8 sm:pt-11 md:pt-14 px-4 text-center adv-animate-panel">
        {/* Handcrafted Compass / Island Sun Emblem */}
        <svg
          width="116"
          height="58"
          viewBox="0 0 116 58"
          fill="none"
          aria-hidden="true"
          className="mb-1 adv-animate-float drop-shadow-[0_6px_12px_rgba(8,22,30,0.55)]"
        >
          {/* Rising tropical sun */}
          <path
            d="M36 42C36 29.8 45.8 20 58 20C70.2 20 80 29.8 80 42"
            fill="#F4C45B"
            stroke="#2d1c10"
            strokeWidth="2.4"
          />
          <path
            d="M58 6V14M32 16L37 21M84 16L79 21M20 33H28M88 33H96"
            stroke="#F6F0DF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Stylized peak & palm silhouette */}
          <path
            d="M32 42L49 26L61 36L71 29L85 42H32Z"
            fill="#176B68"
            stroke="#2d1c10"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Compass needle star at peak */}
          <polygon points="58,10 61,20 58,18 55,20" fill="#E98254" stroke="#2d1c10" strokeWidth="1.2" />
          {/* Golden wave bar */}
          <path
            d="M10 46C22 40 34 50 46 44C58 38 70 50 82 44C94 38 100 44 106 44"
            stroke="#E6CF9D"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M22 52C34 48 46 55 58 50C70 45 82 54 94 50"
            stroke="#F4C45B"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>

        {/* Main Game Logo */}
        <h1
          className="font-display text-[#F6F0DF] tracking-[0.07em] leading-[0.98]"
          style={{
            fontSize: 'clamp(3.3rem, 8.6vw, 6.4rem)',
            textShadow:
              '0 5px 0 #70462C, 0 9px 0 #24150c, 0 16px 34px rgba(4, 14, 20, 0.78)',
            WebkitTextStroke: '1.5px #2d1c10',
          }}
        >
          ISLAND
        </h1>

        {/* Carved Teal Ribbon Subtitle */}
        <div
          className="mt-2 inline-flex items-center gap-3 px-6 sm:px-8 py-1.5 rounded-md border-2 border-[#C9A875]"
          style={{
            background: 'linear-gradient(180deg, #176B68 0%, #123B50 100%)',
            boxShadow: 'inset 0 1px 0 rgba(246,240,223,0.3), 0 4px 0 #0a222e, 0 8px 20px rgba(4,12,18,0.6)',
          }}
        >
          <span className="w-2 h-2 rotate-45 bg-[#F4C45B] shrink-0" aria-hidden="true" />
          <span
            className="font-display text-[#F4C45B] tracking-[0.18em] leading-none pt-[2px]"
            style={{
              fontSize: 'clamp(0.95rem, 2.2vw, 1.4rem)',
              textShadow: '0 2px 0 #1b120a',
            }}
          >
            LAST SURVIVOR
          </span>
          <span className="w-2 h-2 rotate-45 bg-[#F4C45B] shrink-0" aria-hidden="true" />
        </div>
      </div>

      {/* Bottom Action Cluster */}
      <div className="flex flex-col items-center pb-7 sm:pb-10 px-4 gap-4 sm:gap-5 adv-animate-panel">
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 w-full max-w-[300px] sm:max-w-none pointer-events-auto">
          {hasSavedGame && (
            <button
              type="button"
              data-start="true"
              onMouseEnter={() => playUiSound('hover')}
              onClick={() => trigger(onContinue)}
              className="adv-btn adv-btn-gold px-8 py-3.5 text-[16px] sm:text-[17px]"
            >
              <Play size={17} fill="currentColor" />
              <span className="pt-[2px]">Continue</span>
            </button>
          )}

          <button
            type="button"
            data-start={hasSavedGame ? undefined : 'true'}
            onMouseEnter={() => playUiSound('hover')}
            onClick={() => trigger(onNewGame)}
            className={`adv-btn px-8 py-3.5 text-[16px] sm:text-[17px] ${
              hasSavedGame ? 'adv-btn-teal' : 'adv-btn-gold'
            }`}
          >
            <Play size={17} fill={hasSavedGame ? 'none' : 'currentColor'} />
            <span className="pt-[2px]">New Game</span>
          </button>

          <button
            type="button"
            onMouseEnter={() => playUiSound('hover')}
            onClick={() => trigger(onOpenLoad, 'open')}
            className="adv-btn adv-btn-wood px-6 py-3 text-[15px]"
          >
            <FolderOpen size={16} />
            <span className="pt-[2px]">Load Game</span>
          </button>

          <button
            type="button"
            onMouseEnter={() => playUiSound('hover')}
            onClick={() => trigger(onOpenSettings, 'open')}
            className="adv-btn adv-btn-wood px-6 py-3 text-[15px]"
          >
            <Settings size={16} />
            <span className="pt-[2px]">Settings</span>
          </button>

          <button
            type="button"
            onMouseEnter={() => playUiSound('hover')}
            onClick={() => trigger(onOpenCredits, 'open')}
            className="adv-btn adv-btn-wood px-5 py-3 text-[15px]"
          >
            <Info size={16} />
            <span className="pt-[2px]">Credits</span>
          </button>
        </div>

        {/* Quiet inline key guide (desktop/tablet only) */}
        <p
          className="hidden sm:block text-xs text-[#F6F0DF]/88 tracking-wide text-center font-medium"
          style={{ textShadow: '0 2px 6px rgba(4, 14, 20, 0.92)' }}
        >
          WASD Move · Drag Mouse Look · Shift Sprint · Space Jump · E Interact · I Pack · C Craft · B Build · M Map · Esc Pause
        </p>
      </div>
    </div>
  );
};
