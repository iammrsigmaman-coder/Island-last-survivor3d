import React from 'react';

interface ItemIconProps {
  icon: string;
  color?: string;
  size?: number;
  className?: string;
}

const INK = '#21160d';

/**
 * Unified hand-inked illustrated tropical survival item icon set.
 * Every icon shares consistent dark-sepia outlines, layered warm fills, and crisp highlights.
 */
export const ItemIcon: React.FC<ItemIconProps> = ({ icon, color = '#E6CF9D', size = 24, className = '' }) => {
  switch (icon) {
    case 'wood':
    case 'stick':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 16L17 6C18.5 5 20.5 6.8 19.5 8.5L7.5 18.5C5.8 19.8 2.8 17.4 4 16Z" fill={color} stroke={INK} strokeWidth="1.5" />
          <ellipse cx="6" cy="17.2" rx="2.6" ry="2.2" transform="rotate(-38 6 17.2)" fill="#D9B782" stroke={INK} strokeWidth="1.2" />
          <path d="M12 10L15 8M10 13.5L13 11.5" stroke="#4d2e19" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'stone':
    case 'flint':
    case 'coal':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 14.5L6.5 7.5L13 5L19.5 8.5L20 15.5L14 19.5H7.5L4 14.5Z" fill={color} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M6.5 7.5L13 11L19.5 8.5M13 11V19" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'iron':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 15L7 7L14 4.5L20 9.5L18.5 17.5L10 19.5L4 15Z" fill="#59646d" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M9 9.5L13 8L15 11.5L11.5 13L9 9.5Z" fill="#c9dde8" stroke={INK} strokeWidth="1" />
          <path d="M12 15L16 14L15.5 16.5L12.5 17L12 15Z" fill="#aec4d1" />
        </svg>
      );
    case 'clay':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <ellipse cx="12" cy="14.5" rx="8" ry="5" fill={color} stroke={INK} strokeWidth="1.5" />
          <ellipse cx="10.5" cy="11.5" rx="4.5" ry="2.8" fill="#d18460" stroke={INK} strokeWidth="1.2" />
        </svg>
      );
    case 'fiber':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 20V5M12 20C9 15 6 12 4 10M12 20C15 15 18 12 20 10M12 16C9.5 11 8 7 8 5M12 16C14.5 11 16 7 16 5" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M8.5 16.5H15.5" stroke="#C9A875" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'leaf':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5 19C5 10 11 4.5 19.5 4.5C19.5 13 14 19 5 19Z" fill={color} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M5.5 18.5L18.5 5.5M10 14L8.5 10M13.5 10.5L12 7M11 13L15 14.5" stroke="#c3e39f" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'feather':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M19 4C13 4 7 9 6 17L4 20L7 18C15 17 20 11 19 4Z" fill="#F6F0DF" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M7 17.5L18.5 4.5" stroke="#C9A875" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'hide':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M6 5L9 7L12 5L15 7L18 5L19 11L17 19L12 17L7 19L5 11L6 5Z" fill={color} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M8 11H16" stroke="rgba(255,232,200,0.32)" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'rope':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" stroke={INK} strokeWidth="4.6" />
          <circle cx="12" cy="12" r="7.5" stroke={color} strokeWidth="2.8" />
          <circle cx="12" cy="12" r="3.4" stroke="#8f6c3d" strokeWidth="2" />
        </svg>
      );
    case 'coconut':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12.5" r="7.8" fill={color} stroke={INK} strokeWidth="1.5" />
          <path d="M8 8.5C9.5 6.8 12.2 6.2 14.5 6.8" stroke="#9e7448" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="9.6" cy="10.2" r="1.15" fill={INK} />
          <circle cx="13.2" cy="9.4" r="1.15" fill={INK} />
          <circle cx="11.5" cy="12.2" r="1.05" fill={INK} />
        </svg>
      );
    case 'berries':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 4C14.5 4 16 6 16 6C13.5 7.4 11 7 10 4.8C10.5 4.2 11.2 4 12 4Z" fill="#76A85B" stroke={INK} strokeWidth="1.1" />
          <circle cx="8.8" cy="12.6" r="3.8" fill={color} stroke={INK} strokeWidth="1.4" />
          <circle cx="15.2" cy="12.6" r="3.8" fill={color} stroke={INK} strokeWidth="1.4" />
          <circle cx="12" cy="17.2" r="3.8" fill={color} stroke={INK} strokeWidth="1.4" />
          <circle cx="7.6" cy="11.4" r="0.9" fill="#ffd8de" />
          <circle cx="14" cy="11.4" r="0.9" fill="#ffd8de" />
        </svg>
      );
    case 'mushroom':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="9.5" y="12" width="5" height="8" rx="1.6" fill="#F6F0DF" stroke={INK} strokeWidth="1.4" />
          <path d="M3.8 12.2C3.8 7.5 7.4 4.2 12 4.2C16.6 4.2 20.2 7.5 20.2 12.2H3.8Z" fill={color} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="9.2" cy="8.4" r="1.2" fill="#F6F0DF" />
          <circle cx="14.6" cy="9.2" r="1.1" fill="#F6F0DF" />
        </svg>
      );
    case 'fish':
    case 'cooked_fish':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M3.5 12C6.2 7.2 13 7 16.5 12C13 17 6.2 16.8 3.5 12ZM16.5 12L21 8V16L16.5 12Z" fill={color} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="8" cy="11.2" r="1.1" fill={INK} />
          <path d="M11 9.5C12.2 11 12.2 13 11 14.5" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'meat':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <ellipse cx="12" cy="12.5" rx="8" ry="5.8" fill={color} stroke={INK} strokeWidth="1.5" />
          <circle cx="13.5" cy="12.5" r="2.3" fill="#F6F0DF" stroke={INK} strokeWidth="1.1" />
          <path d="M7 10.6C8.2 9.4 10 8.8 11.8 8.8" stroke="rgba(255,235,220,0.45)" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'egg':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 4C8 4 5.5 10.5 5.5 14.5C5.5 18.2 8.4 20.5 12 20.5C15.6 20.5 18.5 18.2 18.5 14.5C18.5 10.5 16 4 12 4Z" fill="#F6F0DF" stroke={INK} strokeWidth="1.5" />
          <path d="M9 12C9 10.2 9.8 8.5 10.8 7.6" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'water':
    case 'water_murky':
    case 'flask':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3.5C12 3.5 6.2 10 6.2 14.2C6.2 17.6 8.8 20.2 12 20.2C15.2 20.2 17.8 17.6 17.8 14.2C17.8 10 12 3.5 12 3.5Z" fill={color} stroke={INK} strokeWidth="1.5" />
          <path d="M9.4 14C9.4 15.6 10.5 16.9 11.9 17.2" stroke="rgba(255,255,255,0.58)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'axe':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5 20L15.5 9.5" stroke="#8a5a32" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M5 20L15.5 9.5" stroke={INK} strokeWidth="0.9" strokeLinecap="round" opacity="0.4" />
          <path d="M12.5 5.5C15.5 4.2 19 6 20 9.5C18 11 16 12 14.5 12.5L11.5 9.5L12.5 5.5Z" fill={color} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M18.6 9.2C17.8 7.4 16 6.4 14.2 6.4" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'pickaxe':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5 20L16 9" stroke="#8a5a32" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M8.5 5.5C12.5 4 17 5.5 20 9.5L17.6 11C15.2 8.6 12.2 7.5 9.2 8L8.5 5.5Z" fill={color} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'knife':
    case 'spear':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5 19L11 13" stroke="#8a5a32" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M10.5 13.5L18.8 4.5C19.5 6.8 18.2 10.6 14 14.2L10.5 13.5Z" fill={color} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'rod':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 20L16 5" stroke="#a06e3e" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M16 5C18 8 18 12 18 15" stroke="#F6F0DF" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M18 15C18 17 16 17.5 15.5 16" stroke="#c9dde8" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="9.5" cy="13.5" r="2.2" fill="#C9A875" stroke={INK} strokeWidth="1.2" />
        </svg>
      );
    case 'torch':
    case 'flame':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M7 20L12.5 12" stroke="#70462C" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M14 4C16.8 7 18 9.2 18 11.4C18 13.8 16.2 15.5 13.8 15.5C11.4 15.5 10 13.8 10 11.4C10 9.4 11.4 7.2 14 4Z" fill="#E98254" stroke={INK} strokeWidth="1.4" />
          <path d="M14 8.5C15.2 10 15.6 10.8 15.6 11.8C15.6 13 14.8 13.8 13.8 13.8C12.8 13.8 12.2 13 12.2 11.8C12.2 10.8 12.8 9.9 14 8.5Z" fill="#F4C45B" />
        </svg>
      );
    case 'bandage':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="8" width="17" height="8" rx="3.5" transform="rotate(-32 12 12)" fill="#F6F0DF" stroke={INK} strokeWidth="1.5" />
          <rect x="9.5" y="9.5" width="5" height="5" rx="1" transform="rotate(-32 12 12)" fill="#E98254" />
        </svg>
      );
    case 'salve':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M7 11H17V17C17 19.2 15 20.5 12 20.5C9 20.5 7 19.2 7 17V11Z" fill="#76A85B" stroke={INK} strokeWidth="1.5" />
          <rect x="6" y="7.5" width="12" height="3.5" rx="1.2" fill="#C9A875" stroke={INK} strokeWidth="1.4" />
          <path d="M12 13.2V17.2M10 15.2H14" stroke="#F6F0DF" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'backpack':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M9 6.5V5.5C9 4.1 10.1 3 11.5 3H12.5C13.9 3 15 4.1 15 5.5V6.5" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          <rect x="5.5" y="6.5" width="13" height="14" rx="4" fill={color} stroke={INK} strokeWidth="1.5" />
          <rect x="8.5" y="13" width="7" height="5" rx="1.4" fill="#C9A875" stroke={INK} strokeWidth="1.2" />
          <rect x="10.8" y="11" width="2.4" height="3" rx="0.6" fill="#F4C45B" stroke={INK} strokeWidth="1" />
        </svg>
      );
    case 'shirt':
    case 'cloak':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M8.5 5L4 8.5L6.5 12L8.5 10.5V19.5H15.5V10.5L17.5 12L20 8.5L15.5 5L12 7L8.5 5Z" fill={color} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'compass':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8" fill="#123B50" stroke="#F4C45B" strokeWidth="1.8" />
          <polygon points="12,6.5 14,12 12,11 10,12" fill="#E98254" />
          <polygon points="12,17.5 14,12 12,13 10,12" fill="#F6F0DF" />
        </svg>
      );
    case 'shell':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4.5 14C4.5 9 8 5.5 12 5.5C16 5.5 19.5 9 19.5 14L15 18.5H9L4.5 14Z" fill="#E6CF9D" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M12 6V18M8.5 8L10.5 18M15.5 8L13.5 18" stroke="#9e7a50" strokeWidth="1.1" />
        </svg>
      );
    case 'filter':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 5.5H20L14 13V19L10 17.5V13L4 5.5Z" fill="#C9A875" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M7.5 8.5H16.5" stroke="#2BA9B3" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,3.5 14.8,9.2 21,10.1 16.5,14.5 17.6,20.7 12,17.8 6.4,20.7 7.5,14.5 3,10.1 9.2,9.2" fill={color} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
  }
};
