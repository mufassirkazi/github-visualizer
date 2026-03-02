'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Stage } from '../components/Stage';
import { Timeline } from '../components/Timeline';
import { createInitialState, processEvent } from '../components/lib/engine';
import { EngineState, ReplayEvent, EventType } from '../components/lib/types';
import { DEMO_EVENTS } from '../components/lib/demo-data';
import { fetchGithubData } from '../components/lib/githubFetcher';
import { normalizeGithubData } from '../components/lib/githubNormalizer';
import { buildPRNarratives, expandNarrativesToReplayEvents } from '../components/lib/prNarrativeBuilder';
import { resolveIdentities, IdentityMap } from '../components/lib/githubIdentity';
import { STAGE_WIDTH, STAGE_HEIGHT } from '../components/lib/coordinates';

// Helper to determine delay based on event type
const getStepDelay = (type: EventType): number => {
  switch (type) {
    case 'ACTOR_MOVE':
      return 2000; // Slower walk (human pace)
    case 'ITEM_PICKUP':
      return 800; // Pause to grab
    case 'ITEM_DROP':
      return 800; // Pause to place
    case 'WORK_SUSPEND':
    case 'WORK_RESUME':
      return 500; // Slight pause
    case 'REVIEW_SUBMITTED':
      return 2000; // Time to read result
    case 'PR_UPDATED':
      return 800; // Visible typing
    case 'PR_MERGED':
      return 2500; // Celebration time
    default:
      return 600; // Default cadence
  }
};

// Debug Overlay Component
const DebugOverlay = ({ event, index, total }: { event: ReplayEvent, index: number, total: number }) => (
  <div className="absolute top-4 left-4 z-50 bg-black/80 text-white p-2 rounded text-[10px] font-mono pointer-events-none opacity-50 hover:opacity-100 transition-opacity">
    <div>STEP: {index} / {total}</div>
    <div className="text-green-400 font-bold">{event.type}</div>
    <div>Actor: {event.actor}</div>
    <div>Target: {event.targetId}</div>
    <div>Time: {new Date(event.timestamp).toLocaleTimeString()}</div>
  </div>
);

export default function Home() {
  // Engine State
  const [state, setState] = useState<EngineState>(createInitialState());
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<{ type: 'ACTOR' | 'ITEM'; id: string } | null>(null);
  
  // UI / Data State
  const [repoUrl, setRepoUrl] = useState('https://github.com/facebook/react');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [mode, setMode] = useState<'DEMO' | 'GITHUB'>('GITHUB');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState<'fetching' | 'processing' | 'ready' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [events, setEvents] = useState<ReplayEvent[]>([]);
  const [identities, setIdentities] = useState<IdentityMap>({});
  const [dataSummary, setDataSummary] = useState<{
    actors: string[];
    prs: number;
    issues: number;
    commits: number;
    reviews: number;
    eventsByType: Record<string, number>;
  } | null>(null);
  
  // Token State
  const [token, setToken] = useState('');
  const [showTokenInput, setShowTokenInput] = useState(false);

  // Layout State
  const [scale, setScale] = useState(1);

  // Refs for mutable loop state
  const eventIndexRef = useRef(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const stateRef = useRef<EngineState>(state);
  const eventsRef = useRef<ReplayEvent[]>(events);
  const isPlayingRef = useRef(isPlaying);

  // Sync ref with state
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Sync events ref
  useEffect(() => {
    eventsRef.current = events;
  }, [events]);
  
  // Sync isPlaying ref
  useEffect(() => {
      isPlayingRef.current = isPlaying;
      if (!isPlaying && timerRef.current) {
          clearTimeout(timerRef.current);
      }
  }, [isPlaying]);

  // Handle Resize
  useEffect(() => {
    const handleResize = () => {
      const scaleX = window.innerWidth / STAGE_WIDTH;
      const scaleY = window.innerHeight / STAGE_HEIGHT;
      // Fit within screen (contain)
      const targetScale = Math.min(scaleX, scaleY); 
      setScale(targetScale);
    };
    
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Load Token from LocalStorage
  useEffect(() => {
    const savedToken = localStorage.getItem('gh_token');
    if (savedToken) setToken(savedToken);
  }, []);

  // Save Token to LocalStorage
  const handleTokenChange = (newToken: string) => {
    setToken(newToken);
    if (newToken) {
      localStorage.setItem('gh_token', newToken);
    } else {
      localStorage.removeItem('gh_token');
    }
  };

  const handleLoadData = async () => {
      if (mode === 'DEMO') {
          // Process demo events to get summary
          const demoActors = [...new Set(DEMO_EVENTS.filter(e => e.actor !== 'system').map(e => e.actor))];
          const demoPRs = DEMO_EVENTS.filter(e => e.type === 'PR_CREATED').length;
          const demoEventsByType: Record<string, number> = {};
          DEMO_EVENTS.forEach(e => {
              demoEventsByType[e.type] = (demoEventsByType[e.type] || 0) + 1;
          });
          
          setDataSummary({
              actors: demoActors,
              prs: demoPRs,
              issues: DEMO_EVENTS.filter(e => e.type === 'ISSUE_CREATED').length,
              commits: DEMO_EVENTS.filter(e => e.type === 'PR_UPDATED').length,
              reviews: DEMO_EVENTS.filter(e => e.type === 'REVIEW_SUBMITTED').length,
              eventsByType: demoEventsByType
          });
          
          setEvents(DEMO_EVENTS);
          setLoadingPhase('ready');
          return;
      }

      setIsLoading(true);
      setLoadingPhase('fetching');
      setError(null);
      setSuccess(null);
      setEvents([]);
      setDataSummary(null);
      
      try {
          // Parse owner/repo
          let owner = '';
          let repo = '';
          
          const cleanUrl = repoUrl.trim().replace(/\/$/, ''); // Remove trailing slash
          
          if (cleanUrl.includes('github.com/')) {
              const parts = cleanUrl.split('github.com/')[1].split('/');
              owner = parts[0];
              repo = parts[1];
          } else {
              const parts = cleanUrl.split('/');
              if (parts.length === 2) {
                  owner = parts[0];
                  repo = parts[1];
              }
          }

          if (!owner || !repo) throw new Error("Invalid repository format. Use 'owner/repo' or full URL.");

          console.log('[Page] Fetching GitHub data...');
          const rawData = await fetchGithubData(owner, repo, date, token);
          
          setLoadingPhase('processing');
          console.log('[Page] Processing and normalizing events...');
          
          // Small delay to show the processing phase
          await new Promise(resolve => setTimeout(resolve, 500));
          
          const normalizedEvents = normalizeGithubData(rawData);
          
          if (normalizedEvents.length === 0) {
              setError("No activity found for this date.");
              setLoadingPhase(null);
              setIsLoading(false);
              return;
          }

          // --- New Narrative Pipeline ---
          const prEvents = normalizedEvents.filter(e => e.targetId.startsWith('PR-'));
          const otherEvents = normalizedEvents.filter(e => 
              !e.targetId.startsWith('PR-') && 
              !['ACTOR_ENTER', 'ACTOR_EXIT', 'ACTOR_MOVE', 'end-of-day'].includes(e.type)
          );

          const narratives = buildPRNarratives(prEvents);
          const finalEvents = expandNarrativesToReplayEvents(narratives, otherEvents);
          
          // Ensure end-of-day exists
          if (!finalEvents.find(e => e.id === 'end-of-day')) {
               finalEvents.push({
                  id: 'end-of-day',
                  timestamp: new Date(`${date}T23:59:59Z`).getTime(),
                  type: 'ACTOR_EXIT',
                  actor: 'system',
                  targetId: '',
                  payload: {}
              });
          }
          
          // Calculate summary
          const actors = [...new Set(finalEvents.filter(e => 
              e.actor !== 'system' && 
              !e.id.startsWith('hydrate-') && 
              !e.id.startsWith('backlog-')
          ).map(e => e.actor))];
          
          const eventsByType: Record<string, number> = {};
          finalEvents.forEach(e => {
              eventsByType[e.type] = (eventsByType[e.type] || 0) + 1;
          });
          
          const summary = {
              actors,
              prs: narratives.length,
              issues: (rawData.issues || []).length,
              commits: finalEvents.filter(e => e.type === 'PR_UPDATED').length,
              reviews: finalEvents.filter(e => e.type === 'REVIEW_SUBMITTED').length,
              eventsByType
          };
          
          console.log('[Page] Data Summary:', summary);
          
          // Resolve Identities & Preload Avatars
          if (summary.actors.length > 0) {
              setLoadingPhase('processing'); 
              console.log('[Page] Resolving identities...');
              
              const identityMap = await resolveIdentities(finalEvents, rawData, token);
              setIdentities(identityMap);
              
              console.log('[Page] Preloading avatars...');
              const uniqueAvatars = Object.values(identityMap).map(i => i.avatarUrl);
              
              await Promise.all(uniqueAvatars.map(url => {
                  return new Promise((resolve) => {
                      const img = new Image();
                      img.src = url;
                      img.onload = resolve;
                      img.onerror = resolve; 
                  });
              }));
          }
          
          setDataSummary(summary);
          setEvents(finalEvents);
          setLoadingPhase('ready');
          setSuccess(`Ready! ${finalEvents.length} events from ${actors.length} contributors.`);
          
      } catch (e: any) {
          console.error('[Page] Error:', e);
          setError(e.message);
          setLoadingPhase(null);
          if (e.message.includes("Rate limit") || e.message.includes("403") || (e.status === 403)) {
            setShowTokenInput(true);
          }
      } finally {
          setIsLoading(false);
      }
  };
  
  const handleStartVisualization = () => {
      if (events.length > 0) {
          setLoadingPhase(null);
          setDataSummary(null);
          startReplay(undefined, events);
      }
  };

  // Strict Playback Step
  const step = useCallback(() => {
      // Access refs directly to avoid stale closures
      if (!isPlayingRef.current) return;

      const currentEvents = eventsRef.current;
      const index = eventIndexRef.current;

      if (index >= currentEvents.length) {
          setIsPlaying(false);
          setIsFinished(true);
          return;
      }

      const event = currentEvents[index];
      
      try {
      // Pure State Update - No Expansion
      const nextState = processEvent(stateRef.current, event);
      
      setState(nextState);
      stateRef.current = nextState; // Immediate update to prevent stale state in fast loops
      
      eventIndexRef.current++;
        
        // Schedule next
        let delay = getStepDelay(event.type);
        
        // Optimization: If we are in FAST_FORWARD phase (handled by engine state?), reduce delay?
        if (nextState.phase === 'FAST_FORWARD') {
            delay = 50; 
        }
        
        timerRef.current = setTimeout(step, delay);
      } catch (error) {
        console.error(`[Playback Error] Step ${index} (${event.type}):`, error);
        setIsPlaying(false);
        setError(`Playback stopped: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
  }, []);

  const startReplay = (startTimeOverride?: number, eventsToUse?: ReplayEvent[]) => {
    const currentEvents = eventsToUse || events;
    if (!currentEvents || currentEvents.length === 0) return;

    // Reset
    const initialState = createInitialState();
    initialState.currentTime = startTimeOverride || currentEvents[0].timestamp - 1000;
    
    setState(initialState);
    stateRef.current = initialState;
    
    // Find index
    if (startTimeOverride) {
        eventIndexRef.current = currentEvents.findIndex(e => e.timestamp >= startTimeOverride);
        if (eventIndexRef.current === -1) eventIndexRef.current = currentEvents.length;
    } else {
        eventIndexRef.current = 0;
    }

    setIsPlaying(true);
    setIsFinished(false);
    
    // Kickoff
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(step, 100);
  };

  const stopReplay = () => {
    setIsPlaying(false);
    if (timerRef.current) clearTimeout(timerRef.current);
  };

  const jumpToTime = (targetTime: number) => {
      stopReplay();
      
      // Fast calculate state
      let tempState = createInitialState();
      tempState.currentTime = eventsRef.current[0].timestamp - 1000;
      
      const targetIndex = eventsRef.current.findIndex(e => e.timestamp > targetTime);
      const endIndex = targetIndex === -1 ? eventsRef.current.length : targetIndex;
      
      for (let i = 0; i < endIndex; i++) {
          tempState = processEvent(tempState, eventsRef.current[i]);
      }
      
      tempState.currentTime = targetTime;
      
      setState(tempState);
      stateRef.current = tempState;
      eventIndexRef.current = endIndex;
      setIsFinished(false);
  };

  const jumpToNextEvent = () => {
      const currentEvents = eventsRef.current;
      const index = eventIndexRef.current;
      
      // Find next significant event index
      let nextIndex = -1;
      for (let i = index + 1; i < currentEvents.length; i++) {
          if (['PR_CREATED', 'PR_UPDATED', 'REVIEW_REQUESTED', 'REVIEW_SUBMITTED', 'PR_MERGED'].includes(currentEvents[i].type)) {
              nextIndex = i;
              break;
          }
      }
      
      if (nextIndex !== -1) {
          jumpToTime(currentEvents[nextIndex].timestamp);
      }
  };

  return (
    <main className="h-screen w-screen overflow-hidden bg-warm-floor flex flex-col relative">
      
      {/* 
        TIMELINE
        Fixed to top of viewport, pushes content down
      */}
      {isPlaying && (
        <div className="relative z-50 shrink-0">
          <Timeline 
            events={events} 
            currentTime={state.currentTime} 
            startTime={new Date(`${date}T00:00:00Z`).getTime()} 
            endTime={new Date(`${date}T23:59:59Z`).getTime()} 
            onJump={jumpToTime}
          />
        </div>
      )}

      {/* 
        STAGE LAYER 
        Scales to fit the remaining space.
      */}
      <div className="flex-1 relative flex items-center justify-center overflow-hidden">
        <div 
          className={`transition-all duration-700 ease-in-out ${!isPlaying ? 'opacity-40 blur-sm scale-[1.02]' : 'opacity-100 blur-0'}`}
          style={{ 
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
            width: STAGE_WIDTH,
            height: STAGE_HEIGHT
          }}
        >
           <Stage 
              state={state} 
              events={events} 
              identities={identities}
              onSelectEntity={setSelectedEntity}
              selectedEntity={selectedEntity}
              onJumpToTime={jumpToTime}
              // Remove card styling when playing for full immersion
              className={isPlaying ? "bg-warm-floor" : "bg-warm-floor rounded-xl shadow-2xl border border-[#8D6E63]"}
           />
        </div>
      </div>

      {/* Debug Overlay */}
      {isPlaying && eventsRef.current[eventIndexRef.current] && (
          <DebugOverlay 
              event={eventsRef.current[eventIndexRef.current]} 
              index={eventIndexRef.current} 
              total={eventsRef.current.length} 
          />
      )}

      {/* 
        HERO OVERLAY 
        Visible when !isPlaying
      */}
      {!isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center z-50 bg-[#2D1B16]/60 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-[#FFF8E1]/95 backdrop-blur-xl shadow-2xl rounded-2xl border border-[#FFF8E1]/20 overflow-hidden p-8 animate-in fade-in zoom-in duration-300 flex flex-col gap-6">
            
            {/* Header */}
            <div className="text-center">
              <h1 className="text-3xl font-extrabold text-[#3E2723] tracking-tight mb-2">
                GitHub Replay
              </h1>
              <p className="text-[#8D6E63] text-sm">
                Visualize development velocity and collaboration patterns.
              </p>
            </div>

            {/* Mode Switcher */}
            <div className="flex bg-[#EBE2CF] p-1 rounded-lg">
              <button 
                onClick={() => setMode('GITHUB')}
                className={`flex-1 py-2 text-sm font-bold rounded-md transition-all ${mode === 'GITHUB' ? 'bg-[#FFF8E1] text-[#3E2723] shadow-sm' : 'text-[#8D6E63] hover:text-[#5D4037]'}`}
              >
                GitHub Repository
              </button>
              <button 
                onClick={() => setMode('DEMO')}
                className={`flex-1 py-2 text-sm font-bold rounded-md transition-all ${mode === 'DEMO' ? 'bg-[#FFF8E1] text-[#d97706] shadow-sm' : 'text-[#8D6E63] hover:text-[#5D4037]'}`}
              >
                View Demo
              </button>
            </div>

            {/* Content Area */}
            <div className="space-y-4">
              {mode === 'GITHUB' ? (
                <>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#8D6E63] mb-1">Repository URL</label>
                    <input 
                      type="text" 
                      value={repoUrl}
                      onChange={(e) => { setRepoUrl(e.target.value); setError(null); }}
                      placeholder="owner/repo"
                      className={`w-full p-3 bg-[#FFF3E0] border rounded-lg focus:outline-none focus:ring-2 transition-all font-mono text-sm text-[#3E2723] placeholder-[#BCAAA4] ${error ? 'border-red-300 focus:ring-red-200' : 'border-[#D7CCC8] focus:ring-[#8D6E63]/30'}`}
                    />
                  </div>
                  
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#8D6E63] mb-1">Date (UTC)</label>
                    <input 
                      type="date" 
                      value={date}
                      onChange={(e) => { setDate(e.target.value); setError(null); }}
                      className="w-full p-3 bg-[#FFF3E0] border border-[#D7CCC8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D6E63]/30 font-mono text-sm text-[#3E2723]"
                    />
                  </div>

                  {/* Token Input (Conditional) */}
                  {(showTokenInput || token) && (
                    <div className="animate-in slide-in-from-top-2 duration-300 pt-2 border-t border-[#D7CCC8] mt-2">
                       <label className="flex justify-between items-center text-[10px] uppercase font-bold text-[#8D6E63] mb-1">
                          <span>GitHub Token (Optional)</span>
                          {token && <button onClick={() => { setToken(''); setShowTokenInput(false); }} className="text-red-400 hover:text-red-500">Clear</button>}
                       </label>
                       <input 
                          type="password" 
                          value={token}
                          onChange={(e) => handleTokenChange(e.target.value)}
                          placeholder="ghp_..."
                          className="w-full p-3 bg-[#FFF3E0] border border-[#D7CCC8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#8D6E63]/30 font-mono text-sm text-[#3E2723]"
                       />
                       <p className="text-[10px] text-[#8D6E63] mt-1">
                         Used only to increase API rate limits. Stored locally.
                       </p>
                    </div>
                  )}

                  {error && (
                    <div className="p-3 bg-red-50 border border-red-100 rounded-lg flex items-start gap-2 animate-in slide-in-from-top-2">
                      <span className="text-red-500 mt-0.5">⚠</span>
                      <div className="flex-1">
                        <p className="text-xs text-red-600 font-medium">{error}</p>
                        {!showTokenInput && (error.includes('Rate limit') || error.includes('403')) && (
                          <button 
                            onClick={() => setShowTokenInput(true)}
                            className="text-xs text-red-700 underline mt-1 font-bold"
                          >
                            Add GitHub Token
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Loading Phase Indicator */}
                  {isLoading && loadingPhase && (
                    <div className="p-4 bg-[#FFF3E0] border border-[#D7CCC8] rounded-lg animate-in slide-in-from-top-2">
                      <div className="flex items-center gap-3 mb-3">
                        <span className="w-5 h-5 border-2 border-[#8D6E63]/30 border-t-[#8D6E63] rounded-full animate-spin"></span>
                        <span className="text-sm font-bold text-[#3E2723]">
                          {loadingPhase === 'fetching' && 'Fetching GitHub data...'}
                          {loadingPhase === 'processing' && 'Processing events & building timeline...'}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <div className={`h-1 flex-1 rounded-full ${loadingPhase === 'fetching' || loadingPhase === 'processing' ? 'bg-[#8D6E63]' : 'bg-[#D7CCC8]'}`}></div>
                        <div className={`h-1 flex-1 rounded-full ${loadingPhase === 'processing' ? 'bg-[#8D6E63]' : 'bg-[#D7CCC8]'}`}></div>
                      </div>
                      <p className="text-[10px] text-[#8D6E63] mt-2">
                        {loadingPhase === 'fetching' && 'Retrieving PRs, issues, commits, and reviews...'}
                        {loadingPhase === 'processing' && 'Analyzing activity patterns and sequencing events...'}
                      </p>
                    </div>
                  )}

                  {/* Data Summary - Show when ready */}
                  {loadingPhase === 'ready' && dataSummary && (
                    <div className="p-4 bg-green-50 border border-green-200 rounded-lg animate-in slide-in-from-top-2 space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="text-green-500 text-lg">✓</span>
                        <span className="text-sm font-bold text-green-700">Data Ready!</span>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-white/60 rounded p-2">
                          <div className="text-[#8D6E63] font-medium">Contributors</div>
                          <div className="text-lg font-bold text-[#3E2723]">{dataSummary.actors.length}</div>
                        </div>
                        <div className="bg-white/60 rounded p-2">
                          <div className="text-[#8D6E63] font-medium">Pull Requests</div>
                          <div className="text-lg font-bold text-[#3E2723]">{dataSummary.prs}</div>
                        </div>
                        <div className="bg-white/60 rounded p-2">
                          <div className="text-[#8D6E63] font-medium">Commits</div>
                          <div className="text-lg font-bold text-[#3E2723]">{dataSummary.commits}</div>
                        </div>
                        <div className="bg-white/60 rounded p-2">
                          <div className="text-[#8D6E63] font-medium">Reviews</div>
                          <div className="text-lg font-bold text-[#3E2723]">{dataSummary.reviews}</div>
                        </div>
                      </div>
                      
                      {dataSummary.actors.length > 0 && (
                        <div className="text-[10px] text-[#8D6E63]">
                          <span className="font-medium">Team: </span>
                          {dataSummary.actors.slice(0, 5).join(', ')}
                          {dataSummary.actors.length > 5 && ` +${dataSummary.actors.length - 5} more`}
                        </div>
                      )}
                      
                      <button 
                        onClick={handleStartVisualization}
                        className="w-full py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold text-sm shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
                      >
                        <span>▶</span> Start Visualization
                      </button>
                    </div>
                  )}

                  {/* Only show main button if not in ready state */}
                  {loadingPhase !== 'ready' && (
                    <button 
                      onClick={handleLoadData}
                      disabled={isLoading || !repoUrl}
                      className="w-full py-4 bg-[#3E2723] hover:bg-[#2D1B16] text-[#FFF8E1] rounded-xl font-bold text-lg shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-0.5 disabled:opacity-50 disabled:translate-y-0 flex items-center justify-center gap-2"
                    >
                      {isLoading ? (
                        <>
                          <span className="w-4 h-4 border-2 border-[#FFF8E1]/30 border-t-[#FFF8E1] rounded-full animate-spin"></span>
                          {loadingPhase === 'fetching' ? 'Fetching...' : 'Processing...'}
                        </>
                      ) : 'Load & Prepare Data'}
                    </button>
                  )}
                  
                  {!showTokenInput && !token && !isLoading && loadingPhase !== 'ready' && (
                     <button onClick={() => setShowTokenInput(true)} className="w-full text-center text-xs text-[#8D6E63] hover:text-[#5D4037] mt-2">
                       Have a GitHub Token?
                     </button>
                  )}
                </>
              ) : (
                <div className="text-center py-4">
                   {loadingPhase !== 'ready' ? (
                     <>
                       <div className="w-16 h-16 bg-[#FFF3E0] text-[#d97706] rounded-full flex items-center justify-center mx-auto mb-4 text-3xl shadow-inner border border-[#D7CCC8]">
                          🚀
                       </div>
                       <h3 className="font-bold text-[#3E2723] mb-2">Stress Test Scenario</h3>
                       <p className="text-sm text-[#8D6E63] mb-6 px-4">
                         Simulates a high-velocity day with multiple active PRs, rapid reviews, and merge conflicts.
                       </p>
                       <button 
                        onClick={handleLoadData}
                        className="w-full py-4 bg-[#d97706] hover:bg-[#b45309] text-white rounded-xl font-bold text-lg shadow-lg hover:shadow-[#d97706]/30 transition-all transform hover:-translate-y-0.5"
                      >
                        Load Demo Data
                      </button>
                     </>
                   ) : dataSummary && (
                     <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg animate-in slide-in-from-top-2 space-y-3 text-left">
                       <div className="flex items-center gap-2">
                         <span className="text-amber-500 text-lg">🚀</span>
                         <span className="text-sm font-bold text-amber-700">Demo Ready!</span>
                       </div>
                       
                       <div className="grid grid-cols-2 gap-2 text-xs">
                         <div className="bg-white/60 rounded p-2">
                           <div className="text-[#8D6E63] font-medium">Team Members</div>
                           <div className="text-lg font-bold text-[#3E2723]">{dataSummary.actors.length}</div>
                         </div>
                         <div className="bg-white/60 rounded p-2">
                           <div className="text-[#8D6E63] font-medium">Pull Requests</div>
                           <div className="text-lg font-bold text-[#3E2723]">{dataSummary.prs}</div>
                         </div>
                         <div className="bg-white/60 rounded p-2">
                           <div className="text-[#8D6E63] font-medium">Commits</div>
                           <div className="text-lg font-bold text-[#3E2723]">{dataSummary.commits}</div>
                         </div>
                         <div className="bg-white/60 rounded p-2">
                           <div className="text-[#8D6E63] font-medium">Reviews</div>
                           <div className="text-lg font-bold text-[#3E2723]">{dataSummary.reviews}</div>
                         </div>
                       </div>
                       
                       <p className="text-[10px] text-[#8D6E63]">
                         A full day simulation with {events.length} events including PR creation, reviews, merge conflicts, and deployments.
                       </p>
                       
                       <button 
                         onClick={handleStartVisualization}
                         className="w-full py-3 bg-[#d97706] hover:bg-[#b45309] text-white rounded-lg font-bold text-sm shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
                       >
                         <span>▶</span> Start Demo
                       </button>
                     </div>
                   )}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* 
        ACTIVE CONTROLS 
        Floating controls when playing
      */}
      {isPlaying && (
        <>
          {/* Bottom Right Playback Controls */}
          <div className="absolute bottom-6 right-6 z-50 flex items-center gap-2 bg-[#FFF8E1]/95 backdrop-blur shadow-xl border border-[#D7CCC8] p-2 rounded-2xl animate-in slide-in-from-bottom-4">
              <button 
                onClick={() => startReplay()} 
                className="p-3 hover:bg-[#EBE2CF] rounded-xl text-[#8D6E63] transition-colors" 
                title="Restart Day"
              >
                  ⏮
              </button>
              
              <button 
                onClick={isPlaying ? stopReplay : () => startReplay(state.currentTime)} 
                className="w-12 h-12 bg-[#3E2723] hover:bg-[#2D1B16] text-[#FFF8E1] rounded-xl flex items-center justify-center text-xl shadow-md transition-transform active:scale-95"
                title={isPlaying ? "Pause" : "Play"}
              >
                  {isPlaying ? '⏸' : '▶'}
              </button>
              
              <button 
                onClick={jumpToNextEvent} 
                className="p-3 hover:bg-[#EBE2CF] rounded-xl text-[#8D6E63] transition-colors" 
                title="Jump to Next Major Event"
              >
                  ⏩
              </button>
          </div>

          {/* HUD / Info (Floating Bottom Left) */}
          <div className="absolute bottom-6 left-6 z-50 bg-[#FFF8E1]/90 backdrop-blur p-3 rounded-xl shadow-lg border border-[#D7CCC8] text-xs font-mono text-[#8D6E63] pointer-events-none animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex gap-4">
               <div>Actors: <span className="font-bold text-[#3E2723]">{Object.keys(state.actors).length}</span></div>
               <div>Items: <span className="font-bold text-[#3E2723]">{Object.keys(state.items).length}</span></div>
            </div>
            {state.phase === 'FAST_FORWARD' && (
               <div className="text-[#d97706] font-bold animate-pulse mt-1 flex items-center gap-1">
                 <span>⏩</span> SKIPPING IDLE TIME
               </div>
            )}
          </div>
        </>
      )}

      {/* Completion Overlay */}
      {isFinished && (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-4 duration-500">
              <div className="bg-[#FFF8E1]/95 backdrop-blur shadow-2xl rounded-full px-6 py-3 border border-[#D7CCC8] flex items-center gap-3">
                  <span className="text-xl">🌙</span>
                  <div>
                      <div className="text-xs font-bold text-[#3E2723] uppercase tracking-wide">End of Day</div>
                      <div className="text-[10px] text-[#8D6E63]">Simulation Complete</div>
                  </div>
                  <button 
                    onClick={() => startReplay()}
                    className="ml-2 bg-[#3E2723] text-[#FFF8E1] px-3 py-1 rounded-full text-xs font-bold hover:bg-[#5D4037] transition-colors"
                  >
                      Replay
                  </button>
              </div>
          </div>
      )}

    </main>
  );
}
