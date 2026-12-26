import React, { useMemo, useState } from 'react';
import { MapPin, RotateCcw, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import { EXPLORED_GRID_SIZE, LAKE_CENTER, LAKE_RADIUS, WORLD_RADIUS } from '../../game/config';
import { groundHeightAt, LANDMARKS } from '../../game/terrainMath';
import { HudSnapshot } from '../../game/types';
import { CompassRoseEmblem, LandmarkIcon } from '../AdventureIcons';
import { playUiSound } from '../uiSound';

interface MapPanelProps {
  hud: HudSnapshot;
  onAddMarker: (label: string) => void;
  onRemoveMarker: (id: string) => void;
}

export const MapPanel: React.FC<MapPanelProps> = ({ hud, onAddMarker, onRemoveMarker }) => {
  const [mapZoom, setMapZoom] = useState(1);
  const [markerLabel, setMarkerLabel] = useState('');

  // Precompute hand-painted nautical chart elevation tiles
  const islandTiles = useMemo(() => {
    const pts: Array<{ x: number; y: number; fill: string }> = [];
    const grid = 48;
    const step = (WORLD_RADIUS * 2) / grid;
    for (let gz = 0; gz < grid; gz++) {
      for (let gx = 0; gx < grid; gx++) {
        const wx = -WORLD_RADIUS + (gx + 0.5) * step;
        const wz = -WORLD_RADIUS + (gz + 0.5) * step;
        const h = groundHeightAt(wx, wz);
        if (h < -2.4) continue;
        let fill = '#5fa7ab'; // shallow reef turquoise
        if (h >= 15) fill = '#7d776a'; // peak granite
        else if (h >= 8.5) fill = '#436e3b'; // highland jungle
        else if (h >= 4.0) fill = '#5f9446'; // lush canopy
        else if (h >= 2.0) fill = '#94bc67'; // coastal meadow
        else if (h >= -0.45) fill = '#e6cf9d'; // warm sandy beach
        pts.push({
          x: ((wx + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400,
          y: ((wz + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400,
          fill,
        });
      }
    }
    return pts;
  }, []);

  const toMapCoord = (w: number) => ((w + WORLD_RADIUS) / (WORLD_RADIUS * 2)) * 400;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_275px] gap-4 items-start">
      {/* Hand-drawn Explorer Sea Chart */}
      <div className="relative rounded-xl border-4 border-[#70462C] bg-[#1e5a6e] shadow-[inset_0_0_24px_rgba(8,26,34,0.65),0_8px_22px_rgba(4,12,18,0.5)] overflow-hidden aspect-square max-h-[520px] mx-auto w-full">
        {/* Corner brass border accent */}
        <div className="pointer-events-none absolute inset-1.5 border border-[#E6CF9D]/45 rounded-lg z-10" />

        {/* Zoom Controls */}
        <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playUiSound('select');
              setMapZoom((z) => Math.min(2.2, +(z + 0.25).toFixed(2)));
            }}
            aria-label="Zoom in map"
            className="adv-btn adv-btn-wood w-9 h-9 p-0"
          >
            <ZoomIn size={15} />
          </button>
          <button
            type="button"
            onClick={() => {
              playUiSound('select');
              setMapZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)));
            }}
            aria-label="Zoom out map"
            className="adv-btn adv-btn-wood w-9 h-9 p-0"
          >
            <ZoomOut size={15} />
          </button>
          {mapZoom > 1 && (
            <button
              type="button"
              onClick={() => {
                playUiSound('click');
                setMapZoom(1);
              }}
              aria-label="Reset zoom"
              className="adv-btn adv-btn-teal w-9 h-9 p-0"
            >
              <RotateCcw size={14} />
            </button>
          )}
        </div>

        {/* Nautical Compass Rose Badge */}
        <div className="absolute bottom-3 left-3 z-20 flex flex-col items-center pointer-events-none">
          <CompassRoseEmblem size={46} />
          <span className="font-display text-[10px] tracking-[0.14em] text-[#F4C45B] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] -mt-1">
            N
          </span>
        </div>

        <svg
          viewBox="0 0 400 400"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full transition-transform duration-200 ease-out"
          style={{ transform: `scale(${mapZoom})` }}
        >
          <defs>
            <radialGradient id="seaChartBg" cx="50%" cy="50%" r="72%">
              <stop offset="0%" stopColor="#267387" />
              <stop offset="70%" stopColor="#164b5e" />
              <stop offset="100%" stopColor="#0e3140" />
            </radialGradient>
          </defs>

          <rect width="400" height="400" fill="url(#seaChartBg)" />

          {/* Subtle nautical rhumb lines */}
          <g stroke="rgba(230,207,157,0.14)" strokeWidth="0.9">
            <line x1="200" y1="0" x2="200" y2="400" strokeDasharray="4 4" />
            <line x1="0" y1="200" x2="400" y2="200" strokeDasharray="4 4" />
            <line x1="0" y1="0" x2="400" y2="400" />
            <line x1="400" y1="0" x2="0" y2="400" />
            <circle cx="200" cy="200" r="142" fill="none" strokeDasharray="6 6" />
          </g>

          {/* Island terrain contours */}
          {islandTiles.map((pt, i) => (
            <rect
              key={i}
              x={pt.x - 4.7}
              y={pt.y - 4.7}
              width={9.4}
              height={9.4}
              rx="1.2"
              fill={pt.fill}
            />
          ))}

          {/* Freshwater lagoon */}
          <circle
            cx={toMapCoord(LAKE_CENTER.x)}
            cy={toMapCoord(LAKE_CENTER.z)}
            r={(LAKE_RADIUS / (WORLD_RADIUS * 2)) * 400}
            fill="#2ba9b3"
            stroke="#e6cf9d"
            strokeWidth="1.2"
          />

          {/* Uncharted Parchment Fog of War */}
          {Array.from({ length: EXPLORED_GRID_SIZE * EXPLORED_GRID_SIZE }).map((_, idx) => {
            if (hud.exploredGrid[idx]) return null;
            const gx = idx % EXPLORED_GRID_SIZE;
            const gz = Math.floor(idx / EXPLORED_GRID_SIZE);
            const cell = 400 / EXPLORED_GRID_SIZE;
            return (
              <rect
                key={idx}
                x={gx * cell - 0.6}
                y={gz * cell - 0.6}
                width={cell + 1.4}
                height={cell + 1.4}
                fill="#dcc79d"
                fillOpacity="0.93"
              />
            );
          })}

          {/* Placed Base Buildings */}
          {hud.buildings.map((b) => {
            const bx = toMapCoord(b.x);
            const by = toMapCoord(b.z);
            return (
              <rect
                key={b.id}
                x={bx - 3.2}
                y={by - 3.2}
                width={6.4}
                height={6.4}
                rx="1"
                fill="#F4C45B"
                stroke="#3a2210"
                strokeWidth="1.2"
              />
            );
          })}

          {/* Discovered Landmarks */}
          {LANDMARKS.filter((lm) => hud.discoveredRegions.includes(lm.id)).map((lm) => {
            const lx = toMapCoord(lm.x);
            const ly = toMapCoord(lm.z);
            return (
              <g key={lm.id}>
                <circle cx={lx} cy={ly} r={6} fill="#123B50" stroke="#F4C45B" strokeWidth="1.6" />
                <text
                  x={lx}
                  y={ly - 9}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontFamily="var(--font-display)"
                  letterSpacing="0.5"
                  fill="#F6F0DF"
                  stroke="#1c120a"
                  strokeWidth="2.8"
                  paintOrder="stroke"
                >
                  {lm.name}
                </text>
              </g>
            );
          })}

          {/* Custom Player Waypoints */}
          {hud.markers.map((m) => {
            const mx = toMapCoord(m.x);
            const my = toMapCoord(m.z);
            return (
              <g key={m.id}>
                <circle cx={mx} cy={my} r={5} fill="#3ad0c4" stroke="#182224" strokeWidth="1.5" />
                <text
                  x={mx}
                  y={my + 13}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontFamily="var(--font-sans)"
                  fontWeight="700"
                  fill="#e4faf8"
                  stroke="#102226"
                  strokeWidth="2.2"
                  paintOrder="stroke"
                >
                  {m.label}
                </text>
              </g>
            );
          })}

          {/* Player Position Arrow */}
          {(() => {
            const px = toMapCoord(hud.playerX);
            const py = toMapCoord(hud.playerZ);
            const deg = (hud.playerYaw * 180) / Math.PI;
            return (
              <g transform={`translate(${px}, ${py}) rotate(${180 - deg})`}>
                <polygon
                  points="0,-9.5 6.8,7 0,3.2 -6.8,7"
                  fill="#E9624A"
                  stroke="#fff5e6"
                  strokeWidth="1.6"
                />
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Right: Parchment Explorer's Ledger */}
      <div className="adv-parchment p-4 space-y-4">
        <div>
          <div className="flex items-center justify-between border-b border-[#8a5a32]/30 pb-1.5 mb-2">
            <h3 className="font-display text-[15px] tracking-[0.055em] text-[#2d1c10]">
              Regions Charted
            </h3>
            <span className="font-mono text-xs font-bold text-[#70462C] tabular-nums">
              {hud.discoveredRegions.length}/{LANDMARKS.length}
            </span>
          </div>

          <div className="space-y-1.5 max-h-[220px] overflow-y-auto island-scroll pr-1">
            {LANDMARKS.map((lm) => {
              const found = hud.discoveredRegions.includes(lm.id);
              return (
                <div
                  key={lm.id}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border ${
                    found
                      ? 'bg-[#ffffff]/45 border-[#8a5a32]/35 text-[#2d1c10]'
                      : 'bg-[#cbb382]/35 border-[#8a5a32]/15 text-[#7a6345]'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-[#123B50]/85 flex items-center justify-center shrink-0">
                    {found ? (
                      <LandmarkIcon id={lm.id} size={13} />
                    ) : (
                      <span className="text-[10px] font-display text-[#E6CF9D]/80 leading-none">?</span>
                    )}
                  </span>
                  <span className="text-[12px] font-semibold truncate">
                    {found ? lm.name : 'Uncharted Coast'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-3 border-t border-[#8a5a32]/30 space-y-2">
          <h3 className="font-display text-[14px] tracking-[0.055em] text-[#2d1c10]">
            Map Pins
          </h3>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={markerLabel}
              onChange={(e) => setMarkerLabel(e.target.value)}
              placeholder="Name this spot..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-[#fffaf0]/80 border border-[#8a5a32]/50 text-xs text-[#2d1c10] placeholder:text-[#8a7150]"
            />
            <button
              type="button"
              onClick={() => {
                playUiSound('click');
                onAddMarker(markerLabel.trim() || hud.regionName);
                setMarkerLabel('');
              }}
              aria-label="Pin current position"
              className="adv-btn adv-btn-teal px-3 py-1.5"
            >
              <MapPin size={15} />
            </button>
          </div>
          <div className="space-y-1 max-h-[120px] overflow-y-auto island-scroll">
            {hud.markers.length === 0 ? (
              <p className="text-[11px] text-[#6d5336] italic">
                Drop a pin to mark your current camp or resource spot.
              </p>
            ) : (
              hud.markers.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-[#123B50]/12 border border-[#8a5a32]/25 text-xs"
                >
                  <span className="font-semibold text-[#176B68] truncate">{m.label}</span>
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound('click');
                      onRemoveMarker(m.id);
                    }}
                    aria-label={`Remove marker ${m.label}`}
                    className="text-[#b84a2a] hover:text-[#7a2410] cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Simple Chart Legend */}
        <div className="pt-2 border-t border-[#8a5a32]/25 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] font-semibold text-[#4e3621]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#E9624A]" /> You
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#F4C45B] border border-[#3a2210]" /> Base
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3ad0c4]" /> Pin
          </span>
        </div>
      </div>
    </div>
  );
};
