import React from 'react';
import { ItemState } from './lib/types';

interface ItemProps {
  item: ItemState;
  x: number;
  y: number;
  rotation: number;
}

export const Item: React.FC<ItemProps> = ({ item, x, y, rotation }) => {
  const isPR = item.type === 'PR';
  const isIssue = item.type === 'ISSUE';

  const getStatusColor = (status: ItemState['status']) => {
    switch (status) {
      case 'APPROVED': return 'bg-teal-600 border-teal-800 shadow-teal-900';
      case 'CHANGES_REQUESTED': return 'bg-red-600 border-red-800 shadow-red-900';
      case 'REVIEW_PENDING': return 'bg-amber-600 border-amber-800 shadow-amber-900';
      case 'MERGED': return 'bg-purple-600 border-purple-800 shadow-purple-900';
      case 'OPEN':
      default: return 'bg-emerald-600 border-emerald-800 shadow-emerald-900';
    }
  };

  const statusColor = getStatusColor(item.status);

  // Issue styling (File Folder)
  if (isIssue) {
      return (
        <div
          className={`absolute flex flex-col items-center justify-center transition-all duration-[2000ms] ease-in-out z-10`}
          style={{
            transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
            width: 36,
            height: 44,
            marginLeft: -18,
            marginTop: -22,
          }}
        >
          {/* File Folder Shape */}
          <div className="w-full h-full bg-slate-100 border-2 border-slate-300 rounded-sm shadow-sm relative flex flex-col items-center justify-center overflow-hidden">
             {/* Tab */}
             <div className="absolute -top-1 left-0 w-1/2 h-2 bg-slate-200 border-t-2 border-l-2 border-r-2 border-slate-300 rounded-t-sm" />
             
             {/* Lines */}
             <div className="w-3/4 h-0.5 bg-slate-300 mb-1" />
             <div className="w-3/4 h-0.5 bg-slate-300 mb-1" />
             <div className="w-1/2 h-0.5 bg-slate-300" />

             {/* ID */}
             <div className="absolute bottom-1 text-[6px] font-bold text-slate-500">
                {item.id.replace('ISSUE-', '#')}
             </div>
          </div>
        </div>
      );
  }

  // PR Styling (Cardboard Box)
  const isMerged = item.status === 'MERGED';
  
  return (
    <div
      className={`absolute transition-all duration-[2000ms] ease-in-out z-10 ${isMerged ? 'opacity-0 !duration-[2000ms]' : ''}`}
      style={{
        transform: `translate(${x}px, ${y + (isMerged ? 150 : 0)}px) rotate(${rotation}deg) scale(${isMerged ? 0.4 : 1})`, 
        width: 44,
        height: 44,
        marginLeft: -22,
        marginTop: -22,
      }}
    >
        <div className={`
            w-full h-full 
            bg-cardboard
            border-4 border-[#8d6e63]
            flex flex-col items-center justify-center 
            text-[10px] font-bold text-[#3e2723] 
            shadow-[0_8px_0_rgba(0,0,0,0.4)] 
            rounded-sm
            active:shadow-[0_4px_0_rgba(0,0,0,0.4)] active:translate-y-[4px]
            transition-all
            overflow-hidden
            relative
        `}>
            {/* Tape */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2 h-full bg-[#d7ccc8] opacity-80" />
            
            {/* Label */}
            <div className={`relative z-10 bg-white/95 px-0.5 rounded shadow-sm border border-slate-200 text-center max-w-[95%] -mt-1`}>
                <div className="truncate text-[9px] leading-tight tracking-tighter">
                    {item.id.replace(/^(PR-|ISSUE-)/, '#')}
                </div>
            </div>
            
            {/* Status Indicator (Sticker) */}
            <div className={`absolute bottom-1 right-1 w-3 h-3 rounded-full border border-white/50 shadow-sm ${statusColor.split(' ')[0]}`} />
        </div>

      {/* Floating Status Icon */}
      {item.status === 'CHANGES_REQUESTED' && (
          <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-2xl animate-bounce drop-shadow-md">🛑</div>
      )}
      {item.status === 'APPROVED' && (
          <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-2xl animate-bounce drop-shadow-md">✅</div>
      )}
      {isMerged && (
        <div className="absolute -top-16 left-1/2 -translate-x-1/2 flex flex-col items-center animate-pulse">
            <div className="text-4xl filter drop-shadow-lg">🚀</div>
            <div className="text-[8px] font-bold text-green-700 bg-white/90 px-2 py-0.5 rounded-full mt-1 border border-green-200">DEPLOYED</div>
        </div>
      )}
    </div>
  );
};
