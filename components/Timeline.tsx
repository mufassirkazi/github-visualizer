import React, { useMemo } from 'react';
import { ReplayEvent } from './lib/types';

interface TimelineProps {
  events: ReplayEvent[];
  currentTime: number;
  startTime: number;
  endTime: number;
  onJump?: (time: number) => void;
}

const IMPORTANT_TYPES = new Set([
  'PR_CREATED', 
  'PR_UPDATED', 
  'REVIEW_REQUESTED', 
  'REVIEW_SUBMITTED', 
  'PR_MERGED'
]);

const getEventColor = (type: string) => {
    switch (type) {
        case 'PR_CREATED': return 'bg-blue-500';
        case 'PR_UPDATED': return 'bg-blue-300';
        case 'REVIEW_REQUESTED': return 'bg-yellow-500';
        case 'REVIEW_SUBMITTED': return 'bg-orange-500';
        case 'PR_MERGED': return 'bg-purple-600';
        default: return 'bg-gray-400';
    }
};

export const Timeline: React.FC<TimelineProps> = ({ events, currentTime, startTime, endTime, onJump }) => {
  const duration = Math.max(1, endTime - startTime);

  const getPosition = (time: number) => {
    return Math.max(0, Math.min(100, ((time - startTime) / duration) * 100));
  };

  // Filter significant events for dots
  const markers = useMemo(() => {
      return events.filter(e => IMPORTANT_TYPES.has(e.type));
  }, [events]);

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!onJump) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const percent = Math.max(0, Math.min(1, x / rect.width));
      const time = startTime + percent * duration;
      onJump(time);
  };

  return (
    <div className="w-full h-14 bg-[#FFF8E1]/95 border-b border-[#D7CCC8] px-4 flex flex-col justify-center shadow-sm backdrop-blur-sm select-none z-50">
      
      {/* Track Container */}
      <div 
        className="relative h-4 w-full cursor-pointer group flex items-center"
        onClick={handleTrackClick}
      >
        {/* Rail */}
        <div className="absolute w-full h-1.5 bg-[#D7CCC8]/50 rounded-full overflow-hidden">
             {/* Progress Fill */}
            <div 
                className="h-full bg-[#d97706]/40 transition-all duration-75 ease-linear"
                style={{ width: `${getPosition(currentTime)}%` }}
            />
        </div>

        {/* Hover Time Indicator (Ghost) - Could add later */}

        {/* Event Markers */}
        {markers.map((event) => (
          <button
            key={event.id}
            onClick={(e) => {
                e.stopPropagation(); // Prevent track click
                onJump && onJump(event.timestamp);
            }}
            className={`absolute w-2.5 h-2.5 rounded-full border border-white/80 shadow-sm transition-transform duration-200 hover:scale-150 hover:z-20 ${getEventColor(event.type)}`}
            style={{ left: `${getPosition(event.timestamp)}%`, transform: 'translate(-50%, 0)' }}
            title={`${new Date(event.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} • ${event.type}\n${event.actor} → ${event.targetId}`}
          />
        ))}

        {/* Playhead */}
        <div
          className="absolute h-4 w-1 bg-[#d97706] rounded-full shadow-md z-10 pointer-events-none transition-all duration-75 ease-linear"
          style={{ left: `${getPosition(currentTime)}%`, transform: 'translateX(-50%)' }}
        />
      </div>

      {/* Labels */}
      <div className="flex justify-between text-[10px] text-[#8D6E63] font-mono mt-1">
        <span>{new Date(startTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
        
        {/* Current Time (Centered) */}
        <span className="font-bold text-[#3E2723]">
            {new Date(currentTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
        </span>
        
        <span>{new Date(endTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
      </div>
    </div>
  );
};
