import React, { useEffect, useMemo } from 'react';
import { EngineState, ReplayEvent } from './lib/types';
import { IdentityMap } from './lib/githubIdentity';
import { STAGE_WIDTH, STAGE_HEIGHT, getActorPositionWithItems, getItemPosition, generateDeskLayout } from './lib/coordinates';
import { Timeline } from './Timeline';
import { Inspector } from './Inspector';
import { WorldMap } from './WorldMap';
import { Actor } from './Actor';
import { Item } from './Item';

interface StageProps {
  state: EngineState;
  events?: ReplayEvent[]; // Optional, for Timeline
  identities?: IdentityMap;
  onSelectEntity?: (entity: { type: 'ACTOR' | 'ITEM'; id: string } | null) => void;
  selectedEntity?: { type: 'ACTOR' | 'ITEM'; id: string } | null;
  onJumpToTime?: (time: number) => void;
  className?: string; // Allow external styling overrides
}

export const Stage: React.FC<StageProps> = ({ 
  state, 
  events = [], 
  identities,
  onSelectEntity, 
  selectedEntity, 
  onJumpToTime,
  className = "bg-warm-floor rounded-xl shadow-2xl border border-[#8D6E63]" // Default to card style if not overridden
}) => {
  const actors = Object.values(state.actors);
  const items = Object.values(state.items);

  // Memoize sorted actor IDs to ensure stable desk assignment
  const sortedActorIds = useMemo(() => actors.map(a => a.id).sort(), [actors]);

  // Update desk layout when actor count changes
  useEffect(() => {
      generateDeskLayout(actors.length);
  }, [actors.length]);

  return (
    <div className={`relative overflow-hidden mx-auto select-none ${className}`}
      style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT }}
      onClick={() => onSelectEntity && onSelectEntity(null)} // Deselect on background click
    >
      {/* Background / Map */}
      <WorldMap actors={Object.values(state.actors)} items={items} />

      {/* Items */}
      {items.map(item => {
        const pos = getItemPosition(item, items, state.actors, sortedActorIds);
        return (
            <Item 
                key={item.id} 
                item={item} 
                x={pos.x} 
                y={pos.y} 
                rotation={pos.rotation} 
            />
        );
      })}

      {/* Actors - Rendered after items to appear "in front" if overlapping (simple z-sort) */}
      {actors.filter(a => a.isPresent).map(actor => {
        const pos = getActorPositionWithItems(actor, actors, items, sortedActorIds);
        return (
            <Actor 
                key={actor.id} 
                actor={actor} 
                x={pos.x} 
                y={pos.y} 
                currentTime={state.currentTime}
                identity={identities ? identities[actor.id] : undefined}
            />
        );
      })}

      <Inspector 
        selectedEntity={selectedEntity || null} 
        currentState={state} 
        events={events} 
        onClose={() => onSelectEntity && onSelectEntity(null)} 
      />
    </div>
  );
};
