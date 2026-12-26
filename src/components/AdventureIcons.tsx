import React from 'react';
import { BuildingKind, RegionId, WeatherType } from '../game/types';

interface IconProps {
  size?: number;
  className?: string;
}

const INK = '#1d140c';

/* =====================================================================
   SURVIVAL VITALS — Cohesive hand-inked adventure emblems
   ===================================================================== */

export const HealthEmblem: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 20.4C12 20.4 4 14.9 4 9.2C4 6.2 6.3 4 9 4C10.6 4 11.6 4.8 12 5.7C12.4 4.8 13.4 4 15 4C17.7 4 20 6.2 20 9.2C20 14.9 12 20.4 12 20.4Z"
      fill="#E9624A"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M7.6 8.6C7.6 7.4 8.5 6.6 9.6 6.6" stroke="#FFD6C9" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const HungerEmblem: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M16.2 4.6C19.2 6.4 19.7 10.7 17.1 13.4C15.5 15 13 15.2 11.2 14.4L7.1 18.5C6.5 19.1 5.5 19.1 4.9 18.5C4.3 17.9 4.3 16.9 4.9 16.3L9 12.2C8.2 10.4 8.5 7.9 10.1 6.3C12.1 4.3 14.4 3.5 16.2 4.6Z"
      fill="#E98254"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <circle cx="5.2" cy="18.6" r="1.5" fill="#F6F0DF" stroke={INK} strokeWidth="1.2" />
    <path d="M12.4 7.3C13.8 6.4 15.5 6.7 16.2 7.8" stroke="#FFE1BF" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const ThirstEmblem: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 3.2C12 3.2 6 10.2 6 14.4C6 17.8 8.7 20.5 12 20.5C15.3 20.5 18 17.8 18 14.4C18 10.2 12 3.2 12 3.2Z"
      fill="#2BA9B3"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M9.3 14.2C9.3 15.9 10.4 17.2 11.9 17.5" stroke="#B7F4F6" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const StaminaEmblem: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M13.5 2.8L5.6 13H11.5L10.3 21.2L18.4 10.8H12.5L13.5 2.8Z"
      fill="#76A85B"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M12 6.8L8.8 11.2" stroke="#DCEFC8" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const EnergyEmblem: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="4.8" fill="#F4C45B" stroke={INK} strokeWidth="1.6" />
    <path
      d="M12 3V5.2M12 18.8V21M3 12H5.2M18.8 12H21M5.6 5.6L7.2 7.2M16.8 16.8L18.4 18.4M18.4 5.6L16.8 7.2M7.2 16.8L5.6 18.4"
      stroke="#F4C45B"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

export const TempEmblem: React.FC<IconProps & { cold?: boolean }> = ({ size = 20, cold, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M9.8 5.2C9.8 4 10.8 3 12 3C13.2 3 14.2 4 14.2 5.2V13.4C15.5 14.2 16.3 15.6 16.3 17.1C16.3 19.5 14.4 21.4 12 21.4C9.6 21.4 7.7 19.5 7.7 17.1C7.7 15.6 8.5 14.2 9.8 13.4V5.2Z"
      fill="#F6F0DF"
      stroke={INK}
      strokeWidth="1.5"
    />
    <path d="M12 8.5V16.8" stroke={cold ? '#37A7D6' : '#E98254'} strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="12" cy="17.1" r="2.6" fill={cold ? '#37A7D6' : '#E98254'} />
  </svg>
);

export const CompassRoseEmblem: React.FC<IconProps & { angleDeg?: number }> = ({
  size = 24,
  angleDeg = 0,
  className,
}) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="13.5" fill="#123B50" stroke="#C9A875" strokeWidth="2" />
    <circle cx="16" cy="16" r="10.2" stroke="rgba(230,207,157,0.35)" strokeWidth="1" strokeDasharray="2 2" />
    <g transform={`rotate(${angleDeg} 16 16)`}>
      <polygon points="16,5 19.2,16 16,14 12.8,16" fill="#E98254" stroke={INK} strokeWidth="0.9" />
      <polygon points="16,27 19.2,16 16,18 12.8,16" fill="#E6CF9D" stroke={INK} strokeWidth="0.9" />
      <circle cx="16" cy="16" r="2" fill="#F4C45B" stroke={INK} strokeWidth="0.9" />
    </g>
  </svg>
);

export const WeatherEmblem: React.FC<{ weather: WeatherType; size?: number }> = ({ weather, size = 18 }) => {
  switch (weather) {
    case 'storm':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6.5 14.5H17.8C19.6 14.5 21 13.1 21 11.4C21 9.8 19.8 8.5 18.2 8.3C17.6 5.9 15.4 4.2 12.8 4.2C9.9 4.2 7.5 6.3 7.2 9.1C5.4 9.4 4 10.9 4 12.8C4 13.7 4.7 14.5 6.5 14.5Z" fill="#7D96A6" stroke={INK} strokeWidth="1.4" />
          <path d="M12.8 14L10.3 18.2H12.9L11.5 21.5L15.4 16.8H12.8L12.8 14Z" fill="#F4C45B" stroke={INK} strokeWidth="1" strokeLinejoin="round" />
        </svg>
      );
    case 'rain':
    case 'heavy_rain':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6.5 14H17.8C19.6 14 21 12.6 21 10.9C21 9.3 19.8 8 18.2 7.8C17.6 5.4 15.4 3.8 12.8 3.8C9.9 3.8 7.5 5.9 7.2 8.6C5.4 8.9 4 10.4 4 12.3C4 13.3 4.8 14 6.5 14Z" fill="#B6CFD8" stroke={INK} strokeWidth="1.4" />
          <path d="M8.5 16.5L7.5 19.5M12.5 16.5L11.5 20.5M16.5 16.5L15.5 19.5" stroke="#53CBE0" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'fog':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 10H18M6 14H20M3 18H16" stroke="#DCE5E4" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'cloudy':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="3.6" fill="#F4C45B" stroke={INK} strokeWidth="1.3" />
          <path d="M7.5 17.5H18C19.7 17.5 21 16.2 21 14.5C21 12.9 19.8 11.7 18.3 11.5C17.8 9.4 15.9 8 13.6 8C11.1 8 9 9.8 8.7 12.2C7 12.4 5.7 13.8 5.7 15.5C5.7 16.6 6.5 17.5 7.5 17.5Z" fill="#EEF1EB" stroke={INK} strokeWidth="1.4" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="4.6" fill="#F4C45B" stroke={INK} strokeWidth="1.4" />
          <path
            d="M12 2.8V5.2M12 18.8V21.2M2.8 12H5.2M18.8 12H21.2M5.5 5.5L7.2 7.2M16.8 16.8L18.5 18.5M18.5 5.5L16.8 7.2M7.2 16.8L5.5 18.5"
            stroke="#F4C45B"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
};

/* =====================================================================
   ACHIEVEMENT TROPHY MEDALLIONS
   ===================================================================== */

export const AchievementEmblem: React.FC<{ icon: string; unlocked: boolean; size?: number }> = ({
  icon,
  unlocked,
  size = 28,
}) => {
  const accent = unlocked ? '#F4C45B' : '#6c7c80';
  const fill = unlocked ? '#70462C' : '#1b2c33';
  const stroke = unlocked ? '#3a2210' : '#0f181c';

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill={fill} stroke={accent} strokeWidth="2" />
      <circle cx="16" cy="16" r="11" stroke={unlocked ? 'rgba(244,196,91,0.4)' : 'rgba(255,255,255,0.08)'} strokeWidth="1" />
      {icon === 'flame' && (
        <path d="M16 7C18.8 11 21 13.4 21 16.8C21 20 18.8 22.5 16 22.5C13.2 22.5 11 20 11 16.8C11 14 13 11.4 16 7Z" fill={unlocked ? '#E98254' : accent} stroke={stroke} strokeWidth="1.2" />
      )}
      {icon === 'home' && (
        <path d="M8.5 16.5L16 10L23.5 16.5V22.5H8.5V16.5Z" fill={unlocked ? '#E6CF9D' : accent} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
      )}
      {icon === 'compass' && (
        <g>
          <polygon points="16,8 19,16 16,14.5 13,16" fill={unlocked ? '#E98254' : accent} />
          <polygon points="16,24 19,16 16,17.5 13,16" fill={unlocked ? '#F6F0DF' : '#4f5e62'} />
        </g>
      )}
      {icon === 'fish' && (
        <path d="M9 16C11 11.8 17 11.8 20.5 16C17 20.2 11 20.2 9 16ZM20.5 16L24 12.8V19.2L20.5 16Z" fill={unlocked ? '#4ec3bd' : accent} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
      )}
      {icon === 'moon' && (
        <path d="M19.5 10C16 10 13.5 12.8 13.5 16.2C13.5 19.6 16.2 22.4 19.6 22.4C15 23.6 10.5 20.6 10.5 15.8C10.5 11.3 14.5 8.6 19.5 10Z" fill={unlocked ? '#F6F0DF' : accent} stroke={stroke} strokeWidth="1.2" />
      )}
      {icon === 'crown' && (
        <path d="M8.5 20.5L10 12L14 15.5L16 10L18 15.5L22 12L23.5 20.5H8.5Z" fill={unlocked ? '#F4C45B' : accent} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
      )}
      {icon === 'hammer' && (
        <path d="M10.5 22L17.5 15M14.5 10.5L22 14.5L19.5 18L12.5 13L14.5 10.5Z" stroke={stroke} fill={unlocked ? '#C9A875' : accent} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {icon === 'map' && (
        <path d="M8.5 11L13.5 9L18.5 11L23.5 9V21L18.5 23L13.5 21L8.5 23V11Z" fill={unlocked ? '#E6CF9D' : accent} stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
      )}
      {icon === 'target' && (
        <g>
          <circle cx="16" cy="16" r="6.5" stroke={unlocked ? '#E98254' : accent} strokeWidth="2" />
          <circle cx="16" cy="16" r="2.2" fill={unlocked ? '#F4C45B' : accent} />
        </g>
      )}
      {icon === 'footprint' && (
        <g fill={unlocked ? '#E6CF9D' : accent}>
          <ellipse cx="14" cy="17.5" rx="3" ry="4.5" />
          <circle cx="11.5" cy="11.5" r="1.3" />
          <circle cx="14" cy="10.4" r="1.3" />
          <circle cx="16.5" cy="11.2" r="1.2" />
          <circle cx="18.6" cy="13" r="1.1" />
        </g>
      )}
    </svg>
  );
};

/* =====================================================================
   MAP LANDMARK PINS
   ===================================================================== */

export const LandmarkIcon: React.FC<{ id: RegionId; size?: number }> = ({ id, size = 16 }) => {
  switch (id) {
    case 'shipwreck':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 4V19M8 8H16M6 14C6 17.5 8.8 19.5 12 19.5C15.2 19.5 18 17.5 18 14" stroke="#E6CF9D" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'cave':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 20L9 6L15 11L19 7L22 20H3Z" fill="#70787C" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M9.5 20C9.5 16.5 11 15 12.5 15C14 15 15.5 16.5 15.5 20H9.5Z" fill="#182022" />
        </svg>
      );
    case 'freshwater':
      return <ThirstEmblem size={size} />;
    case 'mountain':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M2 20L10.5 4.5L15 12L17.5 9L22 20H2Z" fill="#8C9599" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M10.5 4.5L13 9H8L10.5 4.5Z" fill="#F6F0DF" />
        </svg>
      );
    case 'camp':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 19L12 5L21 19H3Z" fill="#E6CF9D" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M12 12L9 19H15L12 12Z" fill="#70462C" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3C12 3 6.5 9.5 6.5 13.8C6.5 17 9 19.5 12 19.5C15 19.5 17.5 17 17.5 13.8C17.5 9.5 12 3 12 3Z" fill="#76A85B" stroke={INK} strokeWidth="1.3" />
        </svg>
      );
  }
};

/* =====================================================================
   BUILDING BLUEPRINT ILLUSTRATIONS (for construction preview pane)
   ===================================================================== */

export const BuildingPreviewArt: React.FC<{ kind: BuildingKind; size?: number }> = ({ kind, size = 76 }) => {
  const stroke = '#2c1b0e';
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
      {kind === 'campfire' && (
        <>
          <ellipse cx="40" cy="60" rx="26" ry="9" fill="#4f5659" stroke={stroke} strokeWidth="2" />
          <path d="M22 57L58 49M58 57L22 49" stroke="#70462C" strokeWidth="6" strokeLinecap="round" />
          <path d="M40 16C48 29 54 36 54 45C54 53 48 58 40 58C32 58 26 53 26 45C26 36 32 29 40 16Z" fill="#E98254" stroke={stroke} strokeWidth="2" />
          <path d="M40 29C44 36 46 40 46 45C46 49.5 43.5 52.5 40 52.5C36.5 52.5 34 49.5 34 45C34 40 36 36 40 29Z" fill="#F4C45B" />
        </>
      )}
      {kind === 'shelter' && (
        <>
          <rect x="16" y="42" width="48" height="24" rx="2" fill="#5c3921" stroke={stroke} strokeWidth="2" />
          <path d="M8 46L40 16L72 46H8Z" fill="#76A85B" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M20 40L40 22L60 40" stroke="#A8D07E" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="33" y="48" width="14" height="18" fill="#2b190d" />
        </>
      )}
      {kind === 'floor' && (
        <>
          <polygon points="40,22 72,38 40,56 8,38" fill="#C9A875" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="8,38 40,56 40,64 8,46" fill="#70462C" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="72,38 40,56 40,64 72,46" fill="#52321e" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M24 30L56 47M16 34L48 51M32 26L64 43" stroke="#70462C" strokeWidth="1.4" />
        </>
      )}
      {kind === 'wall' && (
        <>
          <rect x="14" y="20" width="52" height="44" rx="2" fill="#9c6a42" stroke={stroke} strokeWidth="2.2" />
          <path d="M14 31H66M14 42H66M14 53H66" stroke="#5a361e" strokeWidth="1.8" />
          <rect x="10" y="16" width="8" height="52" rx="2" fill="#70462C" stroke={stroke} strokeWidth="2" />
          <rect x="62" y="16" width="8" height="52" rx="2" fill="#70462C" stroke={stroke} strokeWidth="2" />
        </>
      )}
      {kind === 'door' && (
        <>
          <rect x="12" y="20" width="56" height="44" rx="2" fill="#9c6a42" stroke={stroke} strokeWidth="2.2" />
          <rect x="29" y="34" width="22" height="30" rx="2" fill="#173847" stroke={stroke} strokeWidth="2" />
          <rect x="12" y="18" width="56" height="12" fill="#70462C" stroke={stroke} strokeWidth="2" />
        </>
      )}
      {kind === 'roof' && (
        <>
          <polygon points="8,54 40,22 72,54" fill="#C9A875" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M20 42H60M28 34H52M40 22V54" stroke="#8a5f32" strokeWidth="2" />
        </>
      )}
      {kind === 'chest' && (
        <>
          <rect x="16" y="34" width="48" height="28" rx="4" fill="#8f5932" stroke={stroke} strokeWidth="2.2" />
          <path d="M16 36C16 26 24 22 40 22C56 22 64 26 64 36H16Z" fill="#a86d42" stroke={stroke} strokeWidth="2.2" />
          <rect x="16" y="35" width="48" height="5" fill="#F4C45B" stroke={stroke} strokeWidth="1.5" />
          <rect x="36" y="33" width="8" height="11" rx="2" fill="#F4C45B" stroke={stroke} strokeWidth="1.5" />
        </>
      )}
      {kind === 'bed' && (
        <>
          <rect x="10" y="34" width="60" height="22" rx="4" fill="#70462C" stroke={stroke} strokeWidth="2.2" />
          <rect x="14" y="30" width="52" height="18" rx="3" fill="#C9A875" stroke={stroke} strokeWidth="2" />
          <rect x="16" y="25" width="16" height="13" rx="4" fill="#F6F0DF" stroke={stroke} strokeWidth="1.8" />
          <rect x="34" y="30" width="30" height="18" rx="2" fill="#176B68" stroke={stroke} strokeWidth="1.8" />
        </>
      )}
      {kind === 'workbench' && (
        <>
          <rect x="10" y="30" width="60" height="10" rx="2" fill="#a87042" stroke={stroke} strokeWidth="2.2" />
          <rect x="16" y="40" width="8" height="26" fill="#70462C" stroke={stroke} strokeWidth="2" />
          <rect x="56" y="40" width="8" height="26" fill="#70462C" stroke={stroke} strokeWidth="2" />
          <rect x="24" y="22" width="16" height="8" rx="1" fill="#7a8890" stroke={stroke} strokeWidth="1.8" />
          <path d="M50 28L62 20" stroke="#70462C" strokeWidth="4" strokeLinecap="round" />
        </>
      )}
      {kind === 'water_collector' && (
        <>
          <path d="M22 66L30 34M58 66L50 34M40 66V38" stroke="#70462C" strokeWidth="4" strokeLinecap="round" />
          <path d="M14 20L40 38L66 20H14Z" fill="#76A85B" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="28" y="46" width="24" height="18" rx="3" fill="#b86e4d" stroke={stroke} strokeWidth="2" />
          <ellipse cx="40" cy="46" rx="11" ry="3.5" fill="#2BA9B3" stroke={stroke} strokeWidth="1.5" />
        </>
      )}
      {kind === 'fence' && (
        <>
          {[18, 40, 62].map((x) => (
            <rect key={x} x={x - 4} y="24" width="8" height="42" rx="2" fill="#70462C" stroke={stroke} strokeWidth="2" />
          ))}
          <rect x="10" y="34" width="60" height="7" rx="1" fill="#C9A875" stroke={stroke} strokeWidth="1.8" />
          <rect x="10" y="50" width="60" height="7" rx="1" fill="#C9A875" stroke={stroke} strokeWidth="1.8" />
        </>
      )}
      {kind === 'watchtower' && (
        <>
          <path d="M24 68L29 30M56 68L51 30M26 52H54" stroke="#70462C" strokeWidth="4.5" strokeLinecap="round" />
          <rect x="19" y="28" width="42" height="7" rx="1" fill="#C9A875" stroke={stroke} strokeWidth="2" />
          <path d="M14 24L40 8L66 24H14Z" fill="#76A85B" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
};
