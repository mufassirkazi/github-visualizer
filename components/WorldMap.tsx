import React from 'react';
import { getZoneLayout, getDeskLayout, STAGE_WIDTH, STAGE_HEIGHT } from './lib/coordinates';
import { ActorState, ItemState } from './lib/types';

interface WorldMapProps {
    actors?: ActorState[];
    items?: ItemState[];
}

// Plant SVG Component
const PlantSVG: React.FC<{ scale?: number }> = ({ scale = 1 }) => (
  <svg width={60 * scale} height={60 * scale} viewBox="0 0 60 60" className="overflow-visible drop-shadow-lg">
    {/* Pot */}
    <path d="M20 40 L15 55 Q30 60 45 55 L40 40 Z" fill="#d97706" stroke="#92400e" strokeWidth="2" />
    <ellipse cx="30" cy="40" rx="10" ry="3" fill="#78350f" />
    
    {/* Leaves */}
    <g transform="translate(30, 40)">
      <path d="M0 0 Q-15 -20 -20 -10 Q-10 -5 0 0" fill="#16a34a" stroke="#14532d" strokeWidth="1" transform="rotate(-45)" />
      <path d="M0 0 Q15 -25 20 -15 Q10 -5 0 0" fill="#22c55e" stroke="#14532d" strokeWidth="1" transform="rotate(30)" />
      <path d="M0 0 Q0 -30 -5 -20 Q-2 -10 0 0" fill="#15803d" stroke="#14532d" strokeWidth="1" transform="rotate(-10)" />
      <path d="M0 0 Q-20 -15 -25 -5 Q-10 0 0 0" fill="#4ade80" stroke="#14532d" strokeWidth="1" transform="rotate(-70)" />
      <path d="M0 0 Q20 -20 25 -10 Q10 0 0 0" fill="#166534" stroke="#14532d" strokeWidth="1" transform="rotate(60)" />
    </g>
  </svg>
);

// Couch SVG Component
const CouchSVG: React.FC<{ scale?: number, rotation?: number, color?: string }> = ({ scale = 1, rotation = 0, color = "#E65100" }) => {
  // Darker Orangish
  const baseColor = color; 
  const darkColor = "#BF360C"; 
  const lightColor = "#FF8A65"; 

  return (
    <svg width={100 * scale} height={60 * scale} viewBox="0 0 100 60" className="overflow-visible drop-shadow-md" style={{ transform: `rotate(${rotation}deg)` }}>
      {/* Base */}
      <rect x="0" y="20" width="100" height="40" rx="5" fill={baseColor} stroke={darkColor} strokeWidth="2" />
      {/* Backrest */}
      <rect x="0" y="0" width="100" height="25" rx="5" fill={darkColor} stroke={darkColor} strokeWidth="2" />
      {/* Cushions */}
      <rect x="5" y="25" width="42" height="30" rx="2" fill={lightColor} opacity="0.9" />
      <rect x="53" y="25" width="42" height="30" rx="2" fill={lightColor} opacity="0.9" />
      {/* Armrests */}
      <rect x="-5" y="15" width="10" height="45" rx="3" fill={darkColor} />
      <rect x="95" y="15" width="10" height="45" rx="3" fill={darkColor} />
    </svg>
  );
};

// Modern Sofa SVG Component
const ModernSofaSVG: React.FC<{ scale?: number, rotation?: number }> = ({ scale = 1, rotation = 0 }) => (
    <svg width={110 * scale} height={50 * scale} viewBox="0 0 110 50" className="overflow-visible drop-shadow-md" style={{ transform: `rotate(${rotation}deg)` }}>
        {/* L-Shape Base */}
        <path d="M0 10 h110 v40 h-110 z" fill="#BF360C" />
        {/* Backrest */}
        <path d="M0 0 h110 v15 h-110 z" fill="#E65100" />
        {/* Seat Cushions */}
        <rect x="5" y="15" width="30" height="30" rx="2" fill="#FF8A65" />
        <rect x="40" y="15" width="30" height="30" rx="2" fill="#FF8A65" />
        <rect x="75" y="15" width="30" height="30" rx="2" fill="#FF8A65" />
    </svg>
);

// Coffee Machine SVG Component
const CoffeeMachineSVG: React.FC<{ scale?: number }> = ({ scale = 1 }) => (
  <svg width={40 * scale} height={60 * scale} viewBox="0 0 40 60" className="overflow-visible drop-shadow-md">
    {/* Base */}
    <rect x="0" y="40" width="40" height="20" fill="#212121" />
    {/* Body - Metallic Silver/Grey to contrast with brown */}
    <rect x="5" y="0" width="30" height="40" fill="#9E9E9E" />
    {/* Spout Area */}
    <rect x="10" y="25" width="20" height="15" fill="#424242" />
    {/* Spout */}
    <rect x="18" y="28" width="4" height="4" fill="#E0E0E0" />
    {/* Drip Tray */}
    <rect x="10" y="40" width="20" height="2" fill="#BDBDBD" />
    {/* Screen */}
    <rect x="10" y="5" width="20" height="8" fill="#03A9F4" opacity="0.8" />
    {/* Steam Animation */}
    <g className="animate-pulse">
        <path d="M15 -5 Q20 -10 25 -5" fill="none" stroke="white" strokeWidth="2" opacity="0.5" />
        <path d="M18 -8 Q23 -13 28 -8" fill="none" stroke="white" strokeWidth="2" opacity="0.4" />
    </g>
  </svg>
);

// Pet (Cat) SVG Component - Low Poly 3D Style
const LowPolyCatSVG: React.FC<{ scale?: number, facing?: 'left' | 'right' }> = ({ scale = 1, facing = 'right' }) => {
    // 3D Projection Helpers (Simplified from Actor.tsx)
    const DEPTH = { x: 5, y: -5 };
    const createCube = (x: number, y: number, w: number, h: number, color: string, shade: string, topColor: string) => {
        const front = `M${x},${y} h${w} v${h} h-${w} z`;
        const side = `M${x + w},${y} l${DEPTH.x},${DEPTH.y} v${h} l${-DEPTH.x},${-DEPTH.y} z`;
        const top = `M${x},${y} l${DEPTH.x},${DEPTH.y} h${w} l${-DEPTH.x},${-DEPTH.y} z`;
        return (
            <g>
                <path d={side} fill={shade} />
                <path d={front} fill={color} />
                <path d={top} fill={topColor} />
            </g>
        );
    };

    const transform = facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)';
    
    // Colors (Orange Tabby)
    const bodyColor = '#FB8C00';
    const bodyShade = '#EF6C00';
    const bodyTop = '#FF9800';
    
    const whiteColor = '#FFFFFF';
    const whiteShade = '#E0E0E0';
    const whiteTop = '#F5F5F5';

    return (
        <svg width={40 * scale} height={40 * scale} viewBox="0 0 40 40" className="overflow-visible drop-shadow-md" style={{ transform }}>
            <g className="animate-walk-bounce">
                {/* Tail */}
                <path d="M5 25 Q0 15 5 10" fill="none" stroke={bodyTop} strokeWidth="4" strokeLinecap="round" className="animate-swing" />
                
                {/* Back Legs */}
                <g transform="translate(5, 25)">
                     {createCube(0, 0, 4, 8, bodyColor, bodyShade, bodyTop)}
                </g>
                 <g transform="translate(25, 25)">
                     {createCube(0, 0, 4, 8, bodyColor, bodyShade, bodyTop)}
                </g>

                {/* Body */}
                {createCube(5, 15, 25, 12, bodyColor, bodyShade, bodyTop)}
                
                {/* Front Legs */}
                 <g transform="translate(5, 25)">
                     {createCube(0, 0, 4, 8, whiteColor, whiteShade, whiteTop)}
                </g>
                 <g transform="translate(25, 25)">
                     {createCube(0, 0, 4, 8, whiteColor, whiteShade, whiteTop)}
                </g>

                {/* Head */}
                <g transform="translate(25, 5)">
                    {createCube(0, 0, 12, 10, bodyColor, bodyShade, bodyTop)}
                    {/* Ears */}
                    <path d="M2 0 L4 -4 L6 0 Z" fill={bodyTop} />
                    <path d="M8 0 L10 -4 L12 0 Z" fill={bodyTop} />
                    {/* Eyes */}
                    <rect x="8" y="3" width="2" height="2" fill="#333" />
                    {/* Snout */}
                    <rect x="8" y="6" width="4" height="2" fill={whiteColor} />
                </g>
            </g>
        </svg>
    );
};


// Stray Chair SVG
const StrayChairSVG: React.FC<{ scale?: number, rotation?: number, color?: string }> = ({ scale = 1, rotation = 0, color = "#5D4037" }) => (
    <div style={{ transform: `scale(${scale}) rotate(${rotation}deg)` }} className="relative w-14 h-14">
        {/* Chair - Lighter wood for contrast */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-14 h-14 bg-[#A1887F] rounded-t-2xl shadow-xl border-2 border-[#8D6E63]" />
    </div>
);

// Potted Plant (Tall)
const PlantTallSVG: React.FC<{ scale?: number }> = ({ scale = 1 }) => (
    <svg width={40 * scale} height={80 * scale} viewBox="0 0 40 80" className="overflow-visible drop-shadow-lg">
        {/* Pot */}
        <path d="M10 60 L5 80 H35 L30 60 Z" fill="#5D4037" stroke="#3E2723" />
        {/* Stem */}
        <path d="M20 60 Q20 40 20 20" stroke="#33691E" strokeWidth="4" fill="none" />
        {/* Leaves */}
        <ellipse cx="20" cy="20" rx="15" ry="25" fill="#558B2F" stroke="#33691E" />
        <ellipse cx="20" cy="30" rx="15" ry="20" fill="#689F38" stroke="#33691E" transform="rotate(15, 20, 30)" />
        <ellipse cx="20" cy="30" rx="15" ry="20" fill="#7CB342" stroke="#33691E" transform="rotate(-15, 20, 30)" />
    </svg>
);

// Potted Plant (Round)
const PlantRoundSVG: React.FC<{ scale?: number }> = ({ scale = 1 }) => (
    <svg width={50 * scale} height={50 * scale} viewBox="0 0 50 50" className="overflow-visible drop-shadow-lg">
        {/* Pot */}
        <circle cx="25" cy="40" r="10" fill="#8D6E63" stroke="#5D4037" />
        {/* Bush */}
        <circle cx="25" cy="25" r="15" fill="#4CAF50" stroke="#2E7D32" />
        <circle cx="15" cy="30" r="10" fill="#66BB6A" />
        <circle cx="35" cy="30" r="10" fill="#66BB6A" />
        <circle cx="25" cy="15" r="12" fill="#81C784" />
    </svg>
);

// Office Door SVG
const OfficeDoorSVG: React.FC<{ isOpen: boolean }> = ({ isOpen }) => {
    return (
        <svg width={100} height={10} viewBox="0 0 100 10" className="overflow-visible drop-shadow-md">
            {/* Frame */}
            <rect x="0" y="0" width="100" height="10" fill="#BCAAA4" />
            
            {/* Sliding Doors */}
            <g className="transition-all duration-1000 ease-in-out" style={{ transform: isOpen ? 'translateX(-35px)' : 'translateX(0)' }}>
                <rect x="5" y="-40" width="45" height="50" fill="#90CAF9" opacity="0.6" stroke="#42A5F5" strokeWidth="2" />
                <line x1="40" y1="-30" x2="40" y2="-10" stroke="#42A5F5" strokeWidth="2" />
            </g>
            <g className="transition-all duration-1000 ease-in-out" style={{ transform: isOpen ? 'translateX(35px)' : 'translateX(0)' }}>
                <rect x="50" y="-40" width="45" height="50" fill="#90CAF9" opacity="0.6" stroke="#42A5F5" strokeWidth="2" />
                <line x1="60" y1="-30" x2="60" y2="-10" stroke="#42A5F5" strokeWidth="2" />
            </g>
        </svg>
    );
};

export const WorldMap: React.FC<WorldMapProps> = ({ actors = [], items = [] }) => {
  const zones = getZoneLayout();
  const desks = getDeskLayout();
  
  // Calculate dynamic dimensions for Shared Table
  const sharedItems = items.filter(i => i.location === 'SHARED_TABLE');
  const cols = sharedItems.length > 20 ? 8 : 5;
  const sharedRows = Math.ceil(sharedItems.length / cols);
  
  const dynamicSharedHeight = Math.max(zones.SHARED_TABLE.height, 60 + sharedRows * 50);
  const dynamicSharedWidth = Math.max(zones.SHARED_TABLE.width, 40 + cols * 40);
  
  // Center vertically, but shift up if too tall to avoid Author Table overlap
  let tableTop = zones.SHARED_TABLE.y - dynamicSharedHeight / 2;
  const tableBottom = tableTop + dynamicSharedHeight;
  
  if (tableBottom > 350) {
      tableTop -= (tableBottom - 350);
  }
  
  // Safety check for zone dimensions to prevent NaN CSS values
  const safeZone = (zone: { x: number, y: number, width: number, height: number }) => ({
    x: zone.x || 0,
    y: zone.y || 0,
    width: zone.width || 100,
    height: zone.height || 100
  });

  // Check if anyone is at the gate to open the door
  const isDoorOpen = actors.some(a => a.location === 'GATE' && a.isPresent);

  // Cat State (Internal simple animation state)
  const [catPos, setCatPos] = React.useState({ x: 100, y: 350 });
  const [catTarget, setCatTarget] = React.useState({ x: 100, y: 350 });
  
  // Simple cat roaming logic
  React.useEffect(() => {
      const moveCat = () => {
          // Full roam (avoiding edges)
          const margin = 50;
          const targetX = margin + Math.random() * (STAGE_WIDTH - 2 * margin);
          const targetY = margin + Math.random() * (STAGE_HEIGHT - 2 * margin);
          setCatTarget({ x: targetX, y: targetY });
      };

      const interval = setInterval(moveCat, 8000); // New target every 8s
      return () => clearInterval(interval);
  }, []);

  // Smooth interpolation for cat
  React.useEffect(() => {
      let animId: number;
      const animate = () => {
          setCatPos(prev => {
              const dx = catTarget.x - prev.x;
              const dy = catTarget.y - prev.y;
              if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return prev;
              
              return {
                  x: prev.x + dx * 0.005, // Very slow walk
                  y: prev.y + dy * 0.005
              };
          });
          animId = requestAnimationFrame(animate);
      };
      animId = requestAnimationFrame(animate);
      return () => cancelAnimationFrame(animId);
  }, [catTarget]);

  return (
    <div className="absolute inset-0 pointer-events-none bg-warm-floor">
      {/* Shared Table (Glass Meeting Table) */}
      <div
        className="absolute bg-glass-panel rounded-3xl flex items-center justify-center text-[#8D6E63] font-bold shadow-xl border border-[#FFF8E1]/40 transition-all duration-500"
        style={{
          left: zones.SHARED_TABLE.x - dynamicSharedWidth / 2,
          top: tableTop,
          width: dynamicSharedWidth,
          height: dynamicSharedHeight,
        }}
      >
        <div className="absolute top-4 text-xl tracking-widest opacity-50">OPEN ISSUES / PRs</div>
        {/* Chairs around shared table - Lighter Color for Contrast */}
        <div className="absolute top-10 left-[-20px] w-12 h-12 bg-[#8D6E63] rounded-full shadow-lg border-4 border-[#5D4037]" />
        <div className="absolute top-10 right-[-20px] w-12 h-12 bg-[#8D6E63] rounded-full shadow-lg border-4 border-[#5D4037]" />
        <div className="absolute bottom-10 left-[-20px] w-12 h-12 bg-[#8D6E63] rounded-full shadow-lg border-4 border-[#5D4037]" />
        <div className="absolute bottom-10 right-[-20px] w-12 h-12 bg-[#8D6E63] rounded-full shadow-lg border-4 border-[#5D4037]" />
      </div>

      {/* Author Workspace Area (Warm Desk Area) */}
      <div
        className="absolute bg-warm-desk-area rounded-2xl shadow-inner border border-[#8D6E63]/50"
        style={{
          left: safeZone(zones.AUTHOR_TABLE).x - safeZone(zones.AUTHOR_TABLE).width / 2,
          top: safeZone(zones.AUTHOR_TABLE).y - safeZone(zones.AUTHOR_TABLE).height / 2,
          width: safeZone(zones.AUTHOR_TABLE).width,
          height: safeZone(zones.AUTHOR_TABLE).height,
        }}
      />

      {/* Individual Desks */}
      {desks.map((desk, i) => (
         <div key={i} className="absolute"
            style={{
              left: desk.x - desk.width / 2,
              top: desk.y - desk.height / 2,
              width: desk.width,
              height: desk.height,
            }}
         >
            {/* Chair - Lighter Wood for Contrast against Dark Skin */}
            <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-14 h-14 bg-[#A1887F] rounded-t-2xl shadow-xl border-2 border-[#8D6E63]" />
            
            {/* Desk Surface */}
            <div className="absolute inset-0 bg-[#FFF3E0] rounded-lg border-b-8 border-[#D7CCC8] shadow-md flex items-center justify-center text-[#8D6E63] font-mono text-xs">
                {desk.label}
            </div>
            
            {/* Computer Monitor */}
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-10 h-8 bg-[#2D1B16] rounded-sm border-2 border-[#4E342E] shadow-sm" />
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#8D6E63]" />
         </div>
      ))}

      {/* Review Belt (Teal Glass - Warmer) */}
      <div
        className="absolute border-x-8 border-teal-900/30 bg-teal-700/10 backdrop-blur-sm flex items-center justify-center overflow-hidden shadow-inner"
        style={{
          left: zones.REVIEW_BELT.x - zones.REVIEW_BELT.width / 2,
          top: zones.REVIEW_BELT.y - zones.REVIEW_BELT.height / 2,
          width: zones.REVIEW_BELT.width,
          height: zones.REVIEW_BELT.height,
        }}
      >
        <div className="absolute inset-0 animate-conveyor opacity-20" 
             style={{ 
                 backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 38px, #0f766e 40px)',
                 backgroundSize: '100% 40px' 
             }} 
        />
        <div className="rotate-90 whitespace-nowrap text-teal-800 font-mono font-bold text-lg tracking-widest opacity-60">
           IN REVIEW
        </div>
      </div>

      {/* Changes Belt (Rose Glass - Warmer) */}
      <div
        className="absolute border-x-8 border-rose-900/30 bg-rose-700/10 backdrop-blur-sm flex items-center justify-center overflow-hidden shadow-inner"
        style={{
          left: zones.CHANGES_BELT.x - zones.CHANGES_BELT.width / 2,
          top: zones.CHANGES_BELT.y - zones.CHANGES_BELT.height / 2,
          width: zones.CHANGES_BELT.width,
          height: zones.CHANGES_BELT.height,
        }}
      >
        <div className="absolute inset-0 animate-conveyor opacity-20" 
             style={{ 
                 backgroundImage: 'repeating-linear-gradient(180deg, transparent, transparent 38px, #be123c 40px)',
                 backgroundSize: '100% 40px' 
             }} 
        />
        <div className="rotate-90 whitespace-nowrap text-rose-800 font-mono font-bold text-lg tracking-widest opacity-60">
           CHANGES REQUIRED
        </div>
      </div>
      
      {/* Gate */}
      <div
        className="absolute border-t-8 border-[#D7CCC8] bg-[#FFF3E0] flex items-end justify-center shadow-2xl"
        style={{
          left: zones.GATE.x - zones.GATE.width / 2,
          top: zones.GATE.y - zones.GATE.height / 2,
          width: zones.GATE.width,
          height: zones.GATE.height,
          borderTopLeftRadius: 60,
          borderTopRightRadius: 60,
        }}
      >
        <div className="absolute bottom-0">
            <OfficeDoorSVG isOpen={isDoorOpen} />
        </div>
        <div className="mb-4 text-[#8D6E63] font-bold text-xs tracking-[0.2em]">OFFICE ENTRANCE</div>
      </div>

      {/* Merge Zone (Server Rack / Chute) */}
      <div
        className="absolute bg-[#2D1B16] border-4 border-[#4E342E] rounded-b-xl flex flex-col items-center justify-end shadow-2xl overflow-hidden"
        style={{
          left: zones.MERGE_ZONE.x - zones.MERGE_ZONE.width / 2,
          top: zones.MERGE_ZONE.y - zones.MERGE_ZONE.height / 2,
          width: zones.MERGE_ZONE.width,
          height: zones.MERGE_ZONE.height,
        }}
      >
        {/* Rack Lights */}
        <div className="absolute top-2 w-full flex justify-center gap-1">
            <div className="w-1 h-1 bg-green-500 rounded-full animate-pulse" />
            <div className="w-1 h-1 bg-green-500 rounded-full animate-pulse delay-75" />
            <div className="w-1 h-1 bg-green-500 rounded-full animate-pulse delay-150" />
        </div>
        
        {/* Portal Effect */}
        <div className="absolute inset-x-2 bottom-0 h-1/2 bg-purple-600/20 blur-md animate-pulse" />
        
        <div className="text-center relative z-10 mb-2">
          <div className="text-xs font-bold text-[#8D6E63]">DEPLOY</div>
          <div className="text-[8px] font-mono text-[#5D4037]">PRODUCTION</div>
        </div>
      </div>
      
      {/* Decor: Couches - Moved to extreme left */}
      <div className="absolute top-40 left-10 z-0">
          <ModernSofaSVG scale={1.2} rotation={180} />
      </div>
      <div className="absolute bottom-40 left-[650px] z-0">
          <CouchSVG scale={1.0} rotation={90} />
      </div>

      {/* Decor: Coffee Machine Area - Moved Left & Distinct Color */}
      <div className="absolute top-10 left-[150px] z-0 flex items-end gap-2">
          <div className="w-12 h-16 bg-[#5D4037] rounded-t-lg shadow-lg border-2 border-[#3E2723] flex items-end justify-center pb-2">
              <div className="w-10 h-1 bg-[#3E2723]/50 rounded-full" />
          </div>
          <div className="absolute bottom-4 left-1">
             <CoffeeMachineSVG scale={0.8} />
          </div>
      </div>

      {/* Decor: Stray Chairs Removed */}

      {/* Decor: Pet (Cat Roaming) */}
      <div 
        className="absolute z-10 transition-transform duration-[8000ms] ease-linear"
        style={{ transform: `translate(${catPos.x}px, ${catPos.y}px)` }}
      >
          <LowPolyCatSVG scale={1.2} facing={catTarget.x > catPos.x ? 'right' : 'left'} />
      </div>

      {/* Plants - Added Variety to Left */}
      <div className="absolute top-5 left-5">
          <PlantTallSVG scale={1.0} />
      </div>
      <div className="absolute top-[200px] left-10">
          <PlantRoundSVG scale={0.8} />
      </div>
      <div className="absolute bottom-20 left-20">
          <PlantSVG scale={1.5} />
      </div>
      <div className="absolute top-10 right-[350px]">
          <PlantSVG scale={1.0} />
      </div>
      <div className="absolute bottom-10 right-10">
          <PlantTallSVG scale={0.9} />
      </div>

      {/* Floor Markings / Decor */}
      <div className="absolute bottom-4 right-4 text-[#8D6E63]/30 text-sm font-bold tracking-widest">
        GITHUB REPLAY v3.1 (BROWN MODE)
      </div>

      {/* Debug Labels (Temporary) */}
      {Object.entries(zones).map(([key, zone]) => (
          <div key={key} className="absolute text-[9px] font-mono text-red-500/70 border border-red-500/20 bg-white/40 px-1 pointer-events-none z-50 rounded"
               style={{ left: safeZone(zone).x - safeZone(zone).width/2, top: safeZone(zone).y - safeZone(zone).height/2 - 12 }}>
              {zone.label}
          </div>
      ))}
      {desks.map((desk, i) => (
          <div key={`desk-debug-${i}`} className="absolute text-[8px] font-mono text-blue-500/70 border border-blue-500/20 bg-white/40 px-1 pointer-events-none z-50 rounded"
               style={{ left: desk.x - desk.width/2, top: desk.y - desk.height/2 - 10 }}>
              Desk {desk.label}
          </div>
      ))}
    </div>
  );
};
