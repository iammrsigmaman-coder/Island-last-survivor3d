import React from 'react';
import {
  Anchor,
  Axe,
  Backpack,
  Bandage,
  Compass,
  Droplets,
  Egg,
  Feather,
  Fish,
  Flame,
  Hammer,
  Home,
  Leaf,
  Mountain,
  Package,
  Pickaxe,
  Shield,
  Shirt,
  Sparkles,
  Sword,
  TreePine,
  Waves,
} from 'lucide-react';

interface ItemIconProps {
  icon: string;
  color?: string;
  size?: number;
  className?: string;
}

export const ItemIcon: React.FC<ItemIconProps> = ({ icon, color = '#e6decb', size = 20, className = '' }) => {
  const style = { color };
  switch (icon) {
    case 'axe':
      return <Axe size={size} style={style} className={className} />;
    case 'pickaxe':
      return <Pickaxe size={size} style={style} className={className} />;
    case 'knife':
    case 'spear':
      return <Sword size={size} style={style} className={className} />;
    case 'rod':
      return <Anchor size={size} style={style} className={className} />;
    case 'torch':
    case 'flame':
      return <Flame size={size} style={style} className={className} />;
    case 'water':
    case 'water_murky':
    case 'flask':
      return <Droplets size={size} style={style} className={className} />;
    case 'fish':
    case 'cooked_fish':
      return <Fish size={size} style={style} className={className} />;
    case 'leaf':
    case 'fiber':
    case 'salve':
      return <Leaf size={size} style={style} className={className} />;
    case 'feather':
      return <Feather size={size} style={style} className={className} />;
    case 'egg':
      return <Egg size={size} style={style} className={className} />;
    case 'bandage':
      return <Bandage size={size} style={style} className={className} />;
    case 'backpack':
      return <Backpack size={size} style={style} className={className} />;
    case 'shirt':
    case 'cloak':
      return <Shirt size={size} style={style} className={className} />;
    case 'compass':
      return <Compass size={size} style={style} className={className} />;
    case 'wood':
    case 'stick':
      return <TreePine size={size} style={style} className={className} />;
    case 'stone':
    case 'flint':
    case 'iron':
    case 'coal':
    case 'clay':
      return <Mountain size={size} style={style} className={className} />;
    case 'shelter':
    case 'home':
      return <Home size={size} style={style} className={className} />;
    case 'workbench':
      return <Hammer size={size} style={style} className={className} />;
    case 'shell':
      return <Waves size={size} style={style} className={className} />;
    case 'shield':
      return <Shield size={size} style={style} className={className} />;
    case 'coconut':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
          <circle cx="12" cy="13" r="8" fill={color} stroke="#2a1b10" strokeWidth="1.5" />
          <circle cx="9.5" cy="10" r="1.1" fill="#2a1b10" />
          <circle cx="13" cy="9" r="1.1" fill="#2a1b10" />
          <circle cx="11.5" cy="12" r="1" fill="#2a1b10" />
        </svg>
      );
    case 'berries':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
          <path d="M12 4C14 4 15 6 15 6C13 7 11 7 10 5C10.5 4.2 11.2 4 12 4Z" fill="#5da649" />
          <circle cx="9" cy="13" r="3.6" fill={color} stroke="#3d1118" strokeWidth="1.2" />
          <circle cx="15" cy="13" r="3.6" fill={color} stroke="#3d1118" strokeWidth="1.2" />
          <circle cx="12" cy="17.5" r="3.6" fill={color} stroke="#3d1118" strokeWidth="1.2" />
        </svg>
      );
    case 'mushroom':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
          <path d="M4 12C4 7.5 7.5 4 12 4C16.5 4 20 7.5 20 12H4Z" fill={color} stroke="#332014" strokeWidth="1.4" />
          <rect x="9.5" y="12" width="5" height="8" rx="1.5" fill="#ebe3d0" stroke="#332014" strokeWidth="1.3" />
        </svg>
      );
    case 'meat':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
          <ellipse cx="11.5" cy="12.5" rx="7.5" ry="5.5" fill={color} stroke="#2b1414" strokeWidth="1.5" />
          <circle cx="13" cy="12.5" r="2.2" fill="#efe6d5" stroke="#2b1414" strokeWidth="1" />
        </svg>
      );
    case 'rope':
    case 'filter':
    case 'hide':
      return <Package size={size} style={style} className={className} />;
    default:
      return <Sparkles size={size} style={style} className={className} />;
  }
};
