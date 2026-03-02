import React from 'react';
import { ActorState, ItemState, ReplayEvent } from './lib/types';

interface InspectorProps {
  selectedEntity: { type: 'ACTOR' | 'ITEM'; id: string } | null;
  currentState: {
    actors: Record<string, ActorState>;
    items: Record<string, ItemState>;
  };
  events: ReplayEvent[];
  onClose: () => void;
}

export const Inspector: React.FC<InspectorProps> = ({ selectedEntity, currentState, events, onClose }) => {
  if (!selectedEntity) return null;

  const { type, id } = selectedEntity;

  // Helper to format time
  const formatTime = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // Render Actor Details
  if (type === 'ACTOR') {
    const actor = currentState.actors[id];
    if (!actor) return null;

    const actorEvents = events.filter(e => e.actor === id);
    const prsCreated = actorEvents.filter(e => e.type === 'PR_CREATED').length;
    const reviewsDone = actorEvents.filter(e => e.type === 'REVIEW_SUBMITTED').length;

    return (
      <div className="absolute top-20 right-4 w-80 bg-white/95 backdrop-blur shadow-xl rounded-xl border border-slate-200 p-4 z-50 animate-in slide-in-from-right-10 fade-in duration-300">
        <div className="flex justify-between items-start mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-xl font-bold border-2 border-slate-300">
              {id.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800 capitalize">{id}</h2>
              <div className="text-xs font-mono text-slate-500">{actor.activity} @ {actor.location}</div>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">✕</button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="bg-slate-50 p-2 rounded border border-slate-100 text-center">
            <div className="text-2xl font-bold text-blue-600">{prsCreated}</div>
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">PRs Created</div>
          </div>
          <div className="bg-slate-50 p-2 rounded border border-slate-100 text-center">
            <div className="text-2xl font-bold text-purple-600">{reviewsDone}</div>
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">Reviews</div>
          </div>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Recent Activity</h3>
          {actorEvents.slice(0, 10).map((e) => (
            <div key={e.id} className="text-xs border-l-2 border-slate-200 pl-2 py-1">
              <span className="text-slate-400 font-mono mr-2">{formatTime(e.timestamp)}</span>
              <span className="text-slate-700">{e.type.replace(/_/g, ' ')}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Render Item Details
  if (type === 'ITEM') {
    const item = currentState.items[id];
    // If item is deleted (merged/closed and cleaned up), we might not find it in state, 
    // but we can still show history if we want. For now, require state presence.
    // Actually, let's allow inspecting history even if item is gone from active state?
    // The requirement says "Clicking a PR shows...". If it's gone, we can't click it.
    // So assume it exists.
    if (!item) return null;

    const itemEvents = events.filter(e => e.targetId === id);
    const createdEvent = itemEvents.find(e => e.type === 'PR_CREATED' || e.type === 'ISSUE_CREATED');
    const title = createdEvent?.payload.title || 'Untitled';

    return (
      <div className="absolute top-20 right-4 w-80 bg-white/95 backdrop-blur shadow-xl rounded-xl border border-slate-200 p-4 z-50 animate-in slide-in-from-right-10 fade-in duration-300">
        <div className="flex justify-between items-start mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
               <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                   item.type === 'ISSUE' ? 'bg-blue-100 text-blue-700 border-blue-200' : 'bg-green-100 text-green-700 border-green-200'
               }`}>
                   {item.type}
               </span>
               <span className="font-mono text-slate-400 text-xs">{id}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-800 leading-tight">{title}</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">✕</button>
        </div>

        <div className="mb-4 p-3 bg-slate-50 rounded border border-slate-100">
            <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-500">Status</span>
                <span className="font-bold text-slate-700">{item.status}</span>
            </div>
            <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-500">Owner</span>
                <span className="font-bold text-slate-700 capitalize">{item.owner || 'None'}</span>
            </div>
            {item.type === 'PR' && (
                <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Commits</span>
                    <span className="font-bold text-slate-700">{item.commitCount}</span>
                </div>
            )}
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Timeline</h3>
          {itemEvents.map((e) => (
            <div key={e.id} className="text-xs border-l-2 border-slate-200 pl-2 py-1 relative">
              <div className="flex justify-between items-center mb-0.5">
                  <span className="text-slate-600 font-semibold">{e.type.replace(/_/g, ' ')}</span>
                  <span className="text-slate-400 font-mono text-[10px]">{formatTime(e.timestamp)}</span>
              </div>
              <div className="text-slate-500">by <span className="capitalize text-slate-700">{e.actor}</span></div>
              {e.payload.reviewResult && (
                  <div className="mt-1 px-1.5 py-0.5 bg-yellow-50 text-yellow-700 rounded border border-yellow-100 inline-block">
                      {e.payload.reviewResult}
                  </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
};
