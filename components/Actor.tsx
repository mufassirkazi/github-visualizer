import React, { useRef, useEffect, useState, useMemo } from 'react';
import { ActorState } from './lib/types';
import { Identity } from './lib/githubIdentity';

interface ActorProps {
  actor: ActorState;
  x: number;
  y: number;
  currentTime: number;
  identity?: Identity;
}

// --- Dynamic Palette Generator ---

// Lighter / Pastel Colors to contrast with dark furniture
const SUIT_COLORS = [
  { front: '#90CAF9', side: '#64B5F6', top: '#BBDEFB' }, // Light Blue
  { front: '#B0BEC5', side: '#90A4AE', top: '#CFD8DC' }, // Light Grey
  { front: '#A1887F', side: '#8D6E63', top: '#BCAAA4' }, // Light Brown
  { front: '#9FA8DA', side: '#7986CB', top: '#C5CAE9' }, // Light Indigo
  { front: '#80CBC4', side: '#4DB6AC', top: '#B2DFDB' }, // Light Teal
  { front: '#EF9A9A', side: '#E57373', top: '#FFCDD2' }, // Light Red
  { front: '#CE93D8', side: '#BA68C8', top: '#E1BEE7' }, // Light Purple
  { front: '#FFCC80', side: '#FFB74D', top: '#FFE0B2' }, // Light Orange
];

const SHIRT_COLORS = [
  { front: '#ffffff', side: '#f5f5f5', top: '#fafafa' }, // White
  { front: '#E3F2FD', side: '#BBDEFB', top: '#F5F5F5' }, // Very Light Blue
  { front: '#FFF3E0', side: '#FFE0B2', top: '#FFF8E1' }, // Very Light Cream
  { front: '#F3E5F5', side: '#E1BEE7', top: '#F8BBD0' }, // Very Light Pink
  { front: '#E8F5E9', side: '#C8E6C9', top: '#F1F8E9' }, // Very Light Green
];

const TIE_COLORS = [
  { front: '#FFAB91', side: '#FF8A65', top: '#FFCCBC' }, // Salmon
  { front: '#81D4FA', side: '#4FC3F7', top: '#B3E5FC' }, // Sky Blue
  { front: '#A5D6A7', side: '#81C784', top: '#C8E6C9' }, // Pale Green
  { front: '#FFE082', side: '#FFD54F', top: '#FFECB3' }, // Amber
  { front: '#B39DDB', side: '#9575CD', top: '#D1C4E9' }, // Lavender
];

const HAIR_COLORS = [
  { front: '#5d4037', side: '#3e2723', top: '#795548' }, // Brown
  { front: '#212121', side: '#000000', top: '#424242' }, // Black
  { front: '#fcd34d', side: '#d97706', top: '#fef3c7' }, // Blonde
  { front: '#9ca3af', side: '#6b7280', top: '#d1d5db' }, // Grey
  { front: '#b91c1c', side: '#7f1d1d', top: '#ef4444' }, // Red
  { front: '#fca5a5', side: '#be123c', top: '#fecdd3' }, // Pink
  { front: '#a5b4fc', side: '#4338ca', top: '#c7d2fe' }, // Blue
  { front: '#d6d3d1', side: '#9ca3af', top: '#e7e5e4' }, // White/Grey
];

const SKIN_COLORS = [
  { front: '#ffdbac', side: '#eab676', top: '#ffeec2' }, // Pale
  { front: '#e0ac69', side: '#c68642', top: '#f1c27d' }, // Tan
  { front: '#8d5524', side: '#6d3e15', top: '#af7441' }, // Brown
  { front: '#523428', side: '#3a221b', top: '#6d4c41' }, // Dark Brown
  { front: '#fecaca', side: '#e11d48', top: '#fee2e2' }, // Rosy
];

const SHOES_COLORS = [
  { front: '#171717', side: '#000000', top: '#262626' }, // Black
  { front: '#3e2723', side: '#281815', top: '#5d4037' }, // Dark Brown
  { front: '#be123c', side: '#881337', top: '#e11d48' }, // Red
  { front: '#1d4ed8', side: '#1e3a8a', top: '#2563eb' }, // Blue
];

interface Palette {
  suit: { front: string, side: string, top: string };
  shirt: { front: string, side: string, top: string };
  tie: { front: string, side: string, top: string };
  hair: { front: string, side: string, top: string };
  skin: { front: string, side: string, top: string };
  shoes: { front: string, side: string, top: string };
}

const getHashCode = (str: string) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash);
};

const generatePalette = (actorId: string): Palette => {
  const hash = getHashCode(actorId);
  
  return {
    suit: SUIT_COLORS[hash % SUIT_COLORS.length],
    shirt: SHIRT_COLORS[(hash >> 2) % SHIRT_COLORS.length],
    tie: TIE_COLORS[(hash >> 4) % TIE_COLORS.length],
    hair: HAIR_COLORS[(hash >> 6) % HAIR_COLORS.length],
    skin: SKIN_COLORS[(hash >> 8) % SKIN_COLORS.length],
    shoes: SHOES_COLORS[(hash >> 10) % SHOES_COLORS.length],
  };
};

// --- Low Poly 3D Constants & Helpers ---

// Simple projection: Side face goes +X, -Y. Top face goes +X, -Y.
// Depth Vector: (dx, dy)
const DEPTH = { x: 10, y: -10 };

// Default fallback colors
const DEFAULT_COLORS = { front: '#888888', side: '#666666', top: '#aaaaaa' };

// Helper to generate cube paths
const createCube = (x: number, y: number, w: number, h: number, colors?: { front: string, side: string, top: string }) => {
  // Safely use colors with fallback
  const safeColors = colors || DEFAULT_COLORS;
  
  const front = `M${x},${y} h${w} v${h} h-${w} z`;
  const side = `M${x + w},${y} l${DEPTH.x},${DEPTH.y} v${h} l${-DEPTH.x},${-DEPTH.y} z`;
  const top = `M${x},${y} l${DEPTH.x},${DEPTH.y} h${w} l${-DEPTH.x},${-DEPTH.y} z`;

  return (
    <g>
      <path d={side} fill={safeColors.side || '#666666'} />
      <path d={front} fill={safeColors.front || '#888888'} />
      <path d={top} fill={safeColors.top || '#aaaaaa'} />
    </g>
  );
};

// Helper for Tapered Body (Trapezoid Prism)
const createTaperedBody = (x: number, y: number, wTop: number, wBot: number, h: number, colors?: { front: string, side: string, top: string }) => {
    const safeColors = colors || DEFAULT_COLORS;
    const xTop = x + (wBot - wTop) / 2;
    const front = `M${xTop},${y} h${wTop} l${(wBot-wTop)/2},${h} h-${wBot} z`;
    const side = `M${xTop + wTop},${y} l${DEPTH.x},${DEPTH.y} l${(wBot-wTop)/2},${h} l${-DEPTH.x},${-DEPTH.y} z`;
    const top = `M${xTop},${y} l${DEPTH.x},${DEPTH.y} h${wTop} l${-DEPTH.x},${-DEPTH.y} z`;

    return (
        <g>
            <path d={side} fill={safeColors.side || '#666666'} />
            <path d={front} fill={safeColors.front || '#888888'} />
            <path d={top} fill={safeColors.top || '#aaaaaa'} />
        </g>
    );
};

// Helper for Rounded Block (Approximated with paths for 3D look)
const createRoundedBlock = (x: number, y: number, w: number, h: number, r: number, colors?: { front: string, side: string, top: string }) => {
    const safeColors = colors || DEFAULT_COLORS;
    // Simplified rounded rect with depth
    // Front face
    const front = `M${x+r},${y} h${w-2*r} a${r},${r} 0 0 1 ${r},${r} v${h-2*r} a${r},${r} 0 0 1 -${r},${r} h-${w-2*r} a${r},${r} 0 0 1 -${r},-${r} v-${h-2*r} a${r},${r} 0 0 1 ${r},-${r} z`;
    
    // Side face (simplified projection)
    const side = `M${x + w},${y+r} l${DEPTH.x},${DEPTH.y} v${h-2*r} l${-DEPTH.x},${-DEPTH.y} v-${h-2*r} z`; // Rough approx
    // Top face
    const top = `M${x+r},${y} l${DEPTH.x},${DEPTH.y} h${w-2*r} l${-DEPTH.x},${-DEPTH.y} h-${w-2*r} z`; // Rough approx

    // Fallback to standard cube for complex rounding if needed, but let's try standard rect with rx/ry
    return (
        <g>
            {/* Side Depth */}
            <path d={`M${x+w-r},${y} l${DEPTH.x},${DEPTH.y} l${r},${r} v${h-2*r} l${-DEPTH.x},${-DEPTH.y} v-${h-2*r} z`} fill={safeColors.side || '#666666'} />
            {/* Top Depth */}
            <path d={`M${x},${y+r} l${DEPTH.x},${DEPTH.y} a${r},${r} 0 0 1 ${r},-${r} h${w-2*r} l${-DEPTH.x},${-DEPTH.y} h-${w-2*r} z`} fill={safeColors.top || '#aaaaaa'} />
            {/* Front Face */}
            <rect x={x} y={y} width={w} height={h} rx={r} fill={safeColors.front || '#888888'} />
        </g>
    );
};

// --- Character Presets ---

type Gender = 'M' | 'F';
type BodyType = 'Standard' | 'Broad' | 'Slim';
type HairStyle = 'Short' | 'Spiky' | 'Bald' | 'Bob' | 'Ponytail' | 'Bun' | 'Afro' | 'SidePart';
type OutfitType = 'Suit' | 'Casual' | 'Hoodie' | 'Formal';

interface CharacterPreset {
    gender: Gender;
    body: BodyType;
    hair: HairStyle;
    outfit: OutfitType;
}

const PRESETS: CharacterPreset[] = [
    // Males
    { gender: 'M', body: 'Standard', hair: 'Short', outfit: 'Suit' },
    { gender: 'M', body: 'Broad', hair: 'Bald', outfit: 'Casual' },
    { gender: 'M', body: 'Slim', hair: 'Spiky', outfit: 'Hoodie' },
    { gender: 'M', body: 'Standard', hair: 'SidePart', outfit: 'Formal' },
    { gender: 'M', body: 'Broad', hair: 'Afro', outfit: 'Casual' },
    { gender: 'M', body: 'Slim', hair: 'Short', outfit: 'Suit' },
    { gender: 'M', body: 'Standard', hair: 'Bald', outfit: 'Hoodie' },
    { gender: 'M', body: 'Broad', hair: 'Spiky', outfit: 'Formal' },
    { gender: 'M', body: 'Slim', hair: 'SidePart', outfit: 'Casual' },
    { gender: 'M', body: 'Standard', hair: 'Afro', outfit: 'Suit' },
    
    // Females
    { gender: 'F', body: 'Slim', hair: 'Bob', outfit: 'Suit' },
    { gender: 'F', body: 'Standard', hair: 'Ponytail', outfit: 'Casual' },
    { gender: 'F', body: 'Slim', hair: 'Bun', outfit: 'Hoodie' },
    { gender: 'F', body: 'Standard', hair: 'Short', outfit: 'Formal' },
    { gender: 'F', body: 'Slim', hair: 'Afro', outfit: 'Casual' },
    { gender: 'F', body: 'Standard', hair: 'Bob', outfit: 'Suit' },
    { gender: 'F', body: 'Slim', hair: 'Ponytail', outfit: 'Hoodie' },
    { gender: 'F', body: 'Standard', hair: 'Bun', outfit: 'Formal' },
    { gender: 'F', body: 'Slim', hair: 'Short', outfit: 'Casual' },
    { gender: 'F', body: 'Standard', hair: 'Afro', outfit: 'Suit' },
];

const getCharacterPreset = (id: string): CharacterPreset => {
    const hash = getHashCode(id);
    return PRESETS[hash % PRESETS.length];
};

const LowPolyActorSVG: React.FC<{
  activity: ActorState['activity'];
  isMoving: boolean;
  palette: Palette;
  preset: CharacterPreset;
  avatarUrl?: string;
}> = ({ activity, isMoving, palette, preset, avatarUrl }) => {
  // Dimensions based on Body Type
  const isFemale = preset.gender === 'F';
  const headSize = 24;
  
  let torsoW = 28;
  let torsoWTop = 28;
  let torsoH = 32;
  
  if (preset.body === 'Broad') {
      torsoW = 32;
      torsoWTop = 36; // Taper out
  } else if (preset.body === 'Slim') {
      torsoW = 24;
      torsoWTop = 24;
  }
  
  // Female taper
  if (isFemale) {
      torsoWTop = torsoW * 0.8; // Narrow shoulders
  }

  const limbW = 8;
  const limbH = 32;
  const armW = 7;
  const armH = 28;

  // Positions (Center X = 50)
  const startY = 140;
  const legY = startY - limbH; // 108
  const torsoY = legY - torsoH; // 76
  const headY = torsoY - headSize; // 52

  const centerX = 40; 

  // Animation Classes
  const leftLegClass = isMoving ? 'animate-swing' : '';
  const rightLegClass = isMoving ? 'animate-swing-reverse' : '';
  const leftArmClass = isMoving ? 'animate-swing-reverse' : ''; 
  const rightArmClass = isMoving ? 'animate-swing' : ''; 

  // Posture Logic
  let armRotation = 0;
  let headRotation = 0;
  let headYOffset = 0;
  let torsoRotation = 0;

  if (activity === 'WORKING') {
      armRotation = -60; // Typing
      headRotation = 10; // Head down
      headYOffset = 2;
  } else if (activity === 'REVIEWING') {
      torsoRotation = 5; // Lean forward
      headRotation = 5;
      armRotation = -30; // Arms thinking
  }

  // Colors based on Outfit
  let topColor = palette.suit;
  let bottomColor = palette.suit;
  
  if (preset.outfit === 'Casual') {
      topColor = palette.shirt;
      bottomColor = { ...palette.suit, front: '#374151', side: '#1f2937', top: '#4b5563' }; // Jeans-ish
  } else if (preset.outfit === 'Hoodie') {
      topColor = { ...palette.suit, front: '#64748b', side: '#475569', top: '#94a3b8' }; // Grey Hoodie
      bottomColor = palette.suit;
  } else if (preset.outfit === 'Formal') {
      topColor = palette.shirt; // Blouse/Shirt
      bottomColor = palette.suit; // Slacks/Skirt
  }

  return (
    <svg width="100" height="160" viewBox="0 0 100 160" className="overflow-visible drop-shadow-2xl">
        <defs>
             <filter id="actor-shadow">
              <feDropShadow dx="0" dy="5" stdDeviation="3" floodOpacity="0.3" />
            </filter>
        </defs>

      {/* Shadow */}
      <ellipse cx="50" cy="145" rx="20" ry="6" fill="black" opacity="0.2" />

      {/* Body Group for Lean */}
      <g transform={`rotate(${torsoRotation}, 50, 140)`}>

      {/* RIGHT LEG (Behind) */}
      <g transform={`translate(${centerX + 14}, ${legY})`}>
        <g className={rightLegClass}>
             {createCube(-limbW/2, 0, limbW, limbH, bottomColor)}
             {createCube(-limbW/2, limbH, limbW, 4, palette.shoes)}
        </g>
      </g>

       {/* LEFT LEG (Front) */}
       <g transform={`translate(${centerX + 4}, ${legY})`}>
        <g className={leftLegClass}>
             {createCube(-limbW/2, 0, limbW, limbH, bottomColor)}
             {createCube(-limbW/2, limbH, limbW, 4, palette.shoes)}
        </g>
      </g>

      {/* RIGHT ARM (Behind) */}
       <g transform={`translate(${centerX + (isFemale ? torsoWTop : torsoW) - 2}, ${torsoY + 4}) rotate(${isMoving ? 0 : armRotation})`}>
        <g className={isMoving ? rightArmClass : (activity === 'WORKING' ? 'animate-type' : '')}>
             {createCube(-armW/2, 0, armW, armH, topColor)}
             {createCube(-armW/2, armH, armW, 4, palette.skin)} 
        </g>
      </g>

      {/* TORSO */}
      {isFemale || preset.body === 'Broad' ? (
          createTaperedBody(centerX - (isFemale ? torsoWTop : torsoW)/2 + (isFemale ? 4 : 0), torsoY, torsoWTop, torsoW, torsoH, topColor)
      ) : (
          createCube(centerX - torsoW/2, torsoY, torsoW, torsoH, topColor)
      )}
      
      {/* Outfit Details */}
      {preset.outfit === 'Suit' && (
          <g>
            <path d={`M${centerX},${torsoY} l-4,12 l4,0 z`} fill={palette.tie?.front || DEFAULT_COLORS.front} />
            <path d={`M${centerX},${torsoY} l4,12 l-4,0 z`} fill={palette.tie?.side || DEFAULT_COLORS.side} />
          </g>
      )}
      {preset.outfit === 'Hoodie' && (
          <rect x={centerX - 4} y={torsoY + 10} width="8" height="10" fill="#333" opacity="0.2" rx="2" /> // Pocket
      )}

      {/* LEFT ARM (Front) */}
      <g transform={`translate(${centerX - (isFemale ? torsoWTop/2 : 4)}, ${torsoY + 4}) rotate(${isMoving ? 0 : armRotation})`}>
        <g className={isMoving ? leftArmClass : (activity === 'WORKING' ? 'animate-type-reverse' : '')}>
             {createCube(-armW/2, 0, armW, armH, topColor)}
             {createCube(-armW/2, armH, armW, 4, palette.skin)} 
        </g>
      </g>

      {/* HEAD */}
      <g transform={`translate(${centerX + 2}, ${headY + headYOffset}) rotate(${headRotation}, 6, 12)`}>
          {/* Neck */}
          {createRoundedBlock(4, 20, 8, 4, 2, palette.skin)}
          {/* Head Shape (Rounded Cube) */}
          {createRoundedBlock(0, 0, headSize, headSize, 6, palette.skin)}
          
          {/* Avatar Overlay (if available) */}
          {avatarUrl ? (
              <g>
                  <defs>
                      <clipPath id={`avatar-clip-${avatarUrl}`}>
                          <rect x="0" y="0" width={headSize} height={headSize} rx="6" />
                      </clipPath>
                  </defs>
                  <image 
                      href={avatarUrl} 
                      x="0" 
                      y="0" 
                      width={headSize} 
                      height={headSize} 
                      clipPath={`url(#avatar-clip-${avatarUrl})`}
                      preserveAspectRatio="xMidYMid slice"
                      opacity="0.9"
                  />
                  {/* Slight gloss/shine over avatar */}
                  <rect x="0" y="0" width={headSize} height={headSize} rx="6" fill="url(#gloss)" opacity="0.1" />
              </g>
          ) : (
              <>
                {/* Hair Rendering */}
                {preset.hair === 'Bald' && (
                    <circle cx="6" cy="6" r="2" fill="white" opacity="0.3" />
                )}
                {preset.hair === 'Short' && (
                    <path d={`M0,0 l${DEPTH.x},${DEPTH.y} h${headSize} l${-DEPTH.x},${-DEPTH.y} z`} fill={palette.hair?.top || DEFAULT_COLORS.top} />
                )}
                {preset.hair === 'Spiky' && (
                    <g>
                        <path d={`M0,0 l${DEPTH.x},${DEPTH.y} h${headSize} l${-DEPTH.x},${-DEPTH.y} z`} fill={palette.hair?.top || DEFAULT_COLORS.top} />
                        <path d={`M0,0 l5,-5 l5,5 l5,-5 l5,5 z`} fill={palette.hair?.front || DEFAULT_COLORS.front} />
                    </g>
                )}
                {preset.hair === 'Afro' && (
                    <circle cx="12" cy="12" r="16" fill={palette.hair?.front || DEFAULT_COLORS.front} />
                )}
                {preset.hair === 'Bob' && (
                    <g>
                        <path d={`M0,0 h${headSize} v20 h-4 v-14 h-${headSize-8} v14 h-4 z`} fill={palette.hair?.front || DEFAULT_COLORS.front} />
                        <path d={`M0,0 l${DEPTH.x},${DEPTH.y} h${headSize} l${-DEPTH.x},${-DEPTH.y} z`} fill={palette.hair?.top || DEFAULT_COLORS.top} />
                    </g>
                )}
                {preset.hair === 'Ponytail' && (
                    <g>
                        <path d={`M0,0 h${headSize} v8 h-${headSize} z`} fill={palette.hair?.front || DEFAULT_COLORS.front} />
                        <path d={`M0,0 l${DEPTH.x},${DEPTH.y} h${headSize} l${-DEPTH.x},${-DEPTH.y} z`} fill={palette.hair?.top || DEFAULT_COLORS.top} />
                        <circle cx="28" cy="10" r="6" fill={palette.hair?.side || DEFAULT_COLORS.side} />
                    </g>
                )}
                {preset.hair === 'Bun' && (
                    <g>
                        <path d={`M0,0 h${headSize} v8 h-${headSize} z`} fill={palette.hair?.front || DEFAULT_COLORS.front} />
                        <path d={`M0,0 l${DEPTH.x},${DEPTH.y} h${headSize} l${-DEPTH.x},${-DEPTH.y} z`} fill={palette.hair?.top || DEFAULT_COLORS.top} />
                        <circle cx="12" cy="-5" r="6" fill={palette.hair?.top || DEFAULT_COLORS.top} />
                    </g>
                )}
                {preset.hair === 'SidePart' && (
                    <g>
                        <path d={`M0,0 h${headSize} v6 h-${headSize} z`} fill={palette.hair?.front || DEFAULT_COLORS.front} />
                        <path d={`M0,0 l${DEPTH.x},${DEPTH.y} h${headSize} l${-DEPTH.x},${-DEPTH.y} z`} fill={palette.hair?.top || DEFAULT_COLORS.top} />
                        <line x1="8" y1="-5" x2="8" y2="6" stroke={palette.skin?.front || DEFAULT_COLORS.front} strokeWidth="1" />
                    </g>
                )}
                
                {/* Eyes */}
                <rect x="6" y="10" width="4" height="4" fill="#333" />
                <rect x="16" y="10" width="4" height="4" fill="#333" />
              </>
          )}
      </g>
      
      </g> {/* End Body Rotation Group */}

    </svg>
  );
};

export const Actor: React.FC<ActorProps> = ({ actor, x, y, currentTime, identity }) => {
  const prevPos = useRef({ x, y });
  const [facing, setFacing] = useState<'left' | 'right' | 'up' | 'down'>('down');
  const [isMoving, setIsMoving] = useState(false);
  const moveTimeout = useRef<NodeJS.Timeout | null>(null);

  // Memoize palette and preset
  const palette = useMemo(() => generatePalette(actor.id), [actor.id]);
  const preset = useMemo(() => getCharacterPreset(actor.id), [actor.id]);

  const avatarUrl = identity?.avatarUrl || actor.avatarUrl;
  const displayName = identity?.login || actor.id;

  // Detect movement and direction
  useEffect(() => {
    const dx = x - prevPos.current.x;
    const dy = y - prevPos.current.y;

    if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) {
      setIsMoving(true);
      if (Math.abs(dx) > Math.abs(dy)) {
        setFacing(dx > 0 ? 'right' : 'left');
      } else {
        setFacing(dy > 0 ? 'down' : 'up');
      }

      if (moveTimeout.current) clearTimeout(moveTimeout.current);
      moveTimeout.current = setTimeout(() => {
        setIsMoving(false);
      }, 100); 
    }

    prevPos.current = { x, y };
  }, [x, y]);

  useEffect(() => {
    return () => {
      if (moveTimeout.current) clearTimeout(moveTimeout.current);
    };
  }, []);

  const getActivityIcon = (activity: ActorState['activity']) => {
    switch (activity) {
      case 'WORKING': return '💻';
      case 'REVIEWING': return '🔍';
      case 'WALKING': return '';
      case 'IDLE': default: return '☕';
    }
  };

  const icon = getActivityIcon(actor.activity);

  // Flip horizontal if facing left
  const transform = facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)';

  // Determine if we should show text thought bubble
  const showMessage = actor.message && actor.messageExpiresAt && currentTime < actor.messageExpiresAt;

  return (
    <div
      className="absolute flex flex-col items-center transition-all duration-[2000ms] ease-in-out z-20"
      style={{
        transform: `translate(${x}px, ${y}px)`,
        marginLeft: -50, // Center the SVG (100 width)
        marginTop: -150, // Anchor at feet (approx height 160, feet at 140)
        pointerEvents: 'none', // Let clicks pass through if needed
      }}
    >
      <div 
        className={`relative transition-transform duration-300 origin-bottom ${isMoving ? 'animate-walk-bounce' : ''}`}
        style={{ transform }}
      >
           <LowPolyActorSVG 
              activity={actor.activity} 
              isMoving={isMoving} 
              palette={palette} 
              preset={preset}
              avatarUrl={avatarUrl}
           />
      </div>
        
        {/* Activity Prop/Icon Overlay (Thought Bubble) - Outside flip */}
        {showMessage ? (
             <div className={`absolute top-8 ${facing === 'left' ? 'right-14' : 'left-14'} bg-white/95 backdrop-blur-md rounded-2xl px-4 py-3 shadow-2xl border border-white/50 z-50 animate-in fade-in zoom-in slide-in-from-bottom-2 duration-300 min-w-[140px] max-w-[220px]`}>
                <div className={`text-xs font-semibold text-slate-700 leading-snug text-center`}>
                    {actor.message}
                </div>
                {/* Modern Tail */}
                <div className={`absolute top-1/2 ${facing === 'left' ? '-right-2 rotate-[-45deg]' : '-left-2 rotate-45'} -translate-y-1/2 w-4 h-4 bg-white/95 rounded-bl-md shadow-[-2px_2px_4px_rgba(0,0,0,0.05)]`}></div>
            </div>
        ) : icon && (
            <div className={`absolute -top-2 ${facing === 'left' ? 'left-6' : 'right-6'} bg-white rounded-full w-8 h-8 flex items-center justify-center shadow-lg border border-slate-200 text-lg z-30 animate-float`}>
                {icon}
                {/* Bubble Tail */}
                <div className={`absolute bottom-1 ${facing === 'left' ? 'right-1 rotate-[-45deg]' : 'left-1 rotate-45'} w-2 h-2 bg-white transform translate-y-1/2 -translate-x-1/4 border-b border-r border-slate-200`}></div>
            </div>
        )}
        
        {/* Name Label */}
        <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 bg-[#3E2723]/90 text-[#FFF8E1] px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide shadow-sm backdrop-blur-sm whitespace-nowrap`}>
            {displayName}
        </div>
    </div>
  );
};
