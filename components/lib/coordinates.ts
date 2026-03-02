import { ActorState, ItemState, EngineState } from './types';

export const STAGE_WIDTH = 1000;
export const STAGE_HEIGHT = 800;

const ZONES = {
  SHARED_TABLE: { x: 500, y: 150, width: 300, height: 200, label: 'Shared Table' },
  AUTHOR_TABLE: { x: 250, y: 500, width: 340, height: 240, label: 'Author Workspace' },
  REVIEW_BELT: { x: 780, y: 400, width: 100, height: 700, label: 'Review Belt' },
  CHANGES_BELT: { x: 920, y: 400, width: 100, height: 700, label: 'Changes Belt' },
  GATE: { x: 500, y: 750, width: 100, height: 50, label: 'Gate' },
  MERGE_ZONE: { x: 780, y: 750, width: 100, height: 50, label: 'Ship It!' },
};

export const getZoneLayout = () => ZONES;

// Desk Layout (Dynamic)
// Will be generated based on actor count
let DESK_OFFSETS: { x: number, y: number, label: string }[] = [];

// Helper to generate desk layout dynamically
export const generateDeskLayout = (actorCount: number) => {
    DESK_OFFSETS = [];
    
    // Minimum 1 actor to avoid division by zero / empty layouts
    const safeCount = Math.max(1, actorCount);
    
    // Grow horizontally first (cols), then vertically (rows)
    // Heuristic: Keep aspect ratio somewhat balanced, but favor width
    // e.g. 4 actors -> 2x2, 6 actors -> 3x2, 8 actors -> 4x2, 10 actors -> 5x2
    const cols = Math.max(1, Math.ceil(Math.sqrt(safeCount * 1.5))); 
    const rows = Math.max(1, Math.ceil(safeCount / cols));
    
    const spacingX = 100;
    const spacingY = 120; // More vertical space
    
    // Center the grid
    const startX = -((cols - 1) * spacingX) / 2;
    const startY = -((rows - 1) * spacingY) / 2;

    for (let i = 0; i < safeCount; i++) {
        const row = Math.floor(i / cols);
        const col = i % cols;
        
        DESK_OFFSETS.push({
            x: startX + col * spacingX,
            y: startY + row * spacingY,
            label: (i + 1).toString()
        });
    }
    
    // Update Author Table dimensions to encompass desks
    const paddingX = 60;
    const paddingY = 60;
    ZONES.AUTHOR_TABLE.width = Math.max(340, cols * spacingX + paddingX);
    ZONES.AUTHOR_TABLE.height = Math.max(240, rows * spacingY + paddingY);
};

// Initial generation for demo (will be overridden by Stage)
generateDeskLayout(6);

export const getDeskLayout = () => {
    return DESK_OFFSETS.map((offset) => ({
        x: ZONES.AUTHOR_TABLE.x + offset.x,
        y: ZONES.AUTHOR_TABLE.y + offset.y,
        label: offset.label,
        width: 80,
        height: 60
    }));
};

const DEMO_ACTOR_MAPPING: Record<string, number> = {
    'alice': 0,
    'bob': 1,
    'carol': 2,
    'dave': 3,
    'eve': 4,
    'frank': 5
};

// Updated to assign index sequentially if not in mapping
// Now accepts optional sortedActorIds to ensure stability
export const getDeskIndex = (actorId: string, sortedActorIds?: string[]) => {
    // If we have a complete list, use index in sorted list for 1:1 mapping
    if (sortedActorIds) {
        const index = sortedActorIds.indexOf(actorId);
        if (index !== -1) return index;
    }

    if (Object.prototype.hasOwnProperty.call(DEMO_ACTOR_MAPPING, actorId)) {
        return DEMO_ACTOR_MAPPING[actorId];
    }

    // Fallback dynamic mapping for unknown actors
    let hash = 0;
    for (let i = 0; i < actorId.length; i++) {
        hash = actorId.charCodeAt(i) + ((hash << 5) - hash);
    }
    return Math.abs(hash) % Math.max(1, DESK_OFFSETS.length);
};

// Helper to distribute points in a grid/circle
const getOffset = (index: number, total: number, radius: number) => {
  if (total <= 1) return { x: 0, y: 0 };
  const angle = (index / total) * 2 * Math.PI;
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
  };
};

export const getActorPosition = (
  actor: ActorState,
  allActors: ActorState[],
  sortedActorIds?: string[]
): { x: number; y: number } => {
  // Filter actors at the same location to determine offset
  const actorsAtLoc = allActors.filter((a) => a.location === actor.location);
  const index = actorsAtLoc.findIndex((a) => a.id === actor.id);
  const total = actorsAtLoc.length;

  let baseX = 0;
  let baseY = 0;
  let radius = 0;

  switch (actor.location) {
    case 'SHARED_TABLE':
      baseX = ZONES.SHARED_TABLE.x;
      baseY = ZONES.SHARED_TABLE.y;
      radius = 60;
      break;
    case 'AUTHOR_TABLE':
      // Check if actor is working on someone else's item (Collaboration)
      if (actor.targetId) {
          // ... (collaboration logic handled in getActorPositionWithItems)
      }

      // Use unique desk index based on sorted list
      const deskIdx = getDeskIndex(actor.id, sortedActorIds);
      // Ensure desk exists (fallback to 0 if out of bounds, though generateDeskLayout should prevent this)
      const desk = DESK_OFFSETS[deskIdx] || DESK_OFFSETS[0];
      
      return { 
          x: ZONES.AUTHOR_TABLE.x + desk.x, 
          y: ZONES.AUTHOR_TABLE.y + desk.y - 20 // Sit slightly above/behind desk
      };
    case 'REVIEW_BELT':
      baseX = ZONES.REVIEW_BELT.x;
      baseY = ZONES.REVIEW_BELT.y - ZONES.REVIEW_BELT.height / 2 + 100 + (index * 80); 
      return { x: baseX, y: baseY };
    case 'CHANGES_BELT':
      baseX = ZONES.CHANGES_BELT.x;
      baseY = ZONES.CHANGES_BELT.y - ZONES.CHANGES_BELT.height / 2 + 100 + (index * 80); 
      return { x: baseX, y: baseY };
    case 'GATE':
      return { x: ZONES.GATE.x, y: ZONES.GATE.y };
    case 'MERGE_ZONE':
      // Stand slightly above the rack to "drop" item into it
      return { x: ZONES.MERGE_ZONE.x, y: ZONES.MERGE_ZONE.y - 50 };
  }

  const offset = getOffset(index, total, radius);
  return { x: baseX + offset.x, y: baseY + offset.y };
};

// Updated signature to include items for collaboration logic
export const getActorPositionWithItems = (
    actor: ActorState,
    allActors: ActorState[],
    allItems: ItemState[],
    sortedActorIds?: string[]
): { x: number; y: number } => {
    if (actor.location === 'AUTHOR_TABLE' && actor.targetId) {
        const targetItem = allItems.find(i => i.id === actor.targetId);
        if (targetItem && targetItem.owner && targetItem.owner !== actor.id) {
            // Collaboration! Go to owner's desk.
            const ownerDeskIdx = getDeskIndex(targetItem.owner, sortedActorIds);
            const desk = DESK_OFFSETS[ownerDeskIdx] || DESK_OFFSETS[0];
            // Offset slightly so they don't overlap perfectly
            return {
                x: ZONES.AUTHOR_TABLE.x + desk.x + 20, 
                y: ZONES.AUTHOR_TABLE.y + desk.y - 20
            };
        }
    }
    return getActorPosition(actor, allActors, sortedActorIds);
};

export const getItemPosition = (
  item: ItemState,
  allItems: ItemState[],
  actors: Record<string, ActorState>,
  sortedActorIds?: string[]
): { x: number; y: number; rotation: number } => {
  // 1. If carried, stick to actor
  if (item.carrier && actors[item.carrier]) {
    const carrier = actors[item.carrier];
    // Use the basic position for carrier to avoid recursion/complexity
    // Ideally we pass items to getActorPosition, but for carrying it's usually fine.
    const allActorList = Object.values(actors);
    const carrierPos = getActorPosition(carrier, allActorList, sortedActorIds);
    
    return { 
      x: carrierPos.x + 20, 
      y: carrierPos.y - 10,
      rotation: 15          
    };
  }

  // 2. If not carried, place on table/zone
  const itemsAtLoc = allItems.filter(
    (i) => i.location === item.location && !i.carrier
  );
  const index = itemsAtLoc.findIndex((i) => i.id === item.id);
  
  let baseX = 0;
  let baseY = 0;
  let spreadX = 0;
  let spreadY = 0;

  switch (item.location) {
    case 'SHARED_TABLE':
      baseX = ZONES.SHARED_TABLE.x;
      baseY = ZONES.SHARED_TABLE.y;
      
      const count = itemsAtLoc.length;
      // Expand columns if crowded
      const cols = count > 20 ? 8 : 5;
      
      const row = Math.floor(index / cols);
      const col = index % cols;
      
      const spacingX = 40;
      const spacingY = 50;
      
      const offsetX = (col - (cols - 1) / 2) * spacingX;
      
      // Center vertically based on total rows, but shift up if too tall to avoid Author Table overlap
      const totalRows = Math.ceil(count / cols);
      const totalHeight = totalRows * spacingY;
      let startY = -(totalHeight / 2) + (spacingY / 2);
      
      // Check if bottom edge overlaps (approx y=350 is safe limit)
      const bottomEdge = baseY + (totalHeight / 2);
      if (bottomEdge > 350) {
          startY -= (bottomEdge - 350);
      }
      
      const offsetY = startY + row * spacingY;
      
      return { 
          x: baseX + offsetX, 
          y: baseY + offsetY, 
          rotation: (index % 5 - 2) * 5 
      };

    case 'AUTHOR_TABLE':
      // If item has owner, place on their desk
      if (item.owner) {
          const deskIdx = getDeskIndex(item.owner, sortedActorIds);
          const desk = DESK_OFFSETS[deskIdx] || DESK_OFFSETS[0];
          return {
              x: ZONES.AUTHOR_TABLE.x + desk.x,
              y: ZONES.AUTHOR_TABLE.y + desk.y,
              rotation: 0
          };
      }
      // Fallback for unowned items at author table
      baseX = ZONES.AUTHOR_TABLE.x;
      baseY = ZONES.AUTHOR_TABLE.y;
      spreadX = 60;
      spreadY = 40;
      break;
      
    case 'REVIEW_BELT':
      baseX = ZONES.REVIEW_BELT.x;
      baseY = ZONES.REVIEW_BELT.y - ZONES.REVIEW_BELT.height / 2 + 50 + (index * 60);
      return { x: baseX, y: baseY, rotation: 0 };
    case 'CHANGES_BELT':
      baseX = ZONES.CHANGES_BELT.x;
      baseY = ZONES.CHANGES_BELT.y - ZONES.CHANGES_BELT.height / 2 + 50 + (index * 60);
      return { x: baseX, y: baseY, rotation: 0 };
    case 'MERGE_ZONE':
      // Stack merged items in the exit zone (vertical stack)
      baseX = ZONES.MERGE_ZONE.x;
      baseY = ZONES.MERGE_ZONE.y - 50 - (index * 5); // Start above box (matches actor drop height)
      return { x: baseX, y: baseY, rotation: 0 };
  }

  const offsetX = (index % 3 - 1) * spreadX;
  const offsetY = (Math.floor(index / 3)) * spreadY;

  return { 
    x: baseX + offsetX, 
    y: baseY + offsetY, 
    rotation: 0 
  };
};
