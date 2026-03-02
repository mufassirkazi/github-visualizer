import { createInitialState, processEvent, expandEvent } from './engine';
import { ReplayEvent, EngineState } from './types';

// Helper to format time
const formatTime = (ms: number) => {
    if (ms === 0) return "00:00";
    const date = new Date(ms);
    return date.toISOString().substr(11, 8); // HH:mm:ss
};

const mockEvents: ReplayEvent[] = [
  // 09:00:00 - Alice starts
  {
    id: '1', timestamp: new Date('2023-01-01T09:00:00Z').getTime(), 
    type: 'PR_CREATED', actor: 'alice', targetId: 'PR-101', payload: {}
  },
  // 09:05:00 - Alice works (5 mins later - Threshold is 5 mins, so might not FF or just barely)
  {
    id: '2', timestamp: new Date('2023-01-01T09:05:00Z').getTime(), 
    type: 'PR_UPDATED', actor: 'alice', targetId: 'PR-101', payload: {}
  },
  // 12:00:00 - Alice comes back after lunch (3 hours later - Should FF)
  {
    id: '3', timestamp: new Date('2023-01-01T12:00:00Z').getTime(), 
    type: 'PR_UPDATED', actor: 'alice', targetId: 'PR-101', payload: {}
  },
  // 12:01:00 - Bob reviews (1 min later - No FF)
  {
    id: '4', timestamp: new Date('2023-01-01T12:01:00Z').getTime(), 
    type: 'REVIEW_REQUESTED', actor: 'alice', targetId: 'PR-101', payload: {}
  },
  // 17:00:00 - Bob finally reviews (5 hours later - Should FF)
  {
    id: '5', timestamp: new Date('2023-01-01T17:00:00Z').getTime(), 
    type: 'REVIEW_SUBMITTED', actor: 'bob', targetId: 'PR-101', payload: { reviewResult: 'APPROVE' }
  }
];

const logState = (step: string, event: ReplayEvent, state: EngineState, prevTime: number) => {
  const timeDiff = state.currentTime - prevTime;
  const isFF = timeDiff > state.config.fastForwardThresholdMs;
  
  if (isFF) {
      console.log(`\n>>> FAST FORWARD >>> Skipped ${Math.floor(timeDiff / 1000 / 60)} minutes`);
  }

  console.log(`\n--- ${step} [${formatTime(state.currentTime)}] ---`);
  console.log(`    Event: ${event.type} (by ${event.actor})`);
  
  // Log Actors
  Object.values(state.actors).forEach(actor => {
      if (actor.isPresent) {
          console.log(`    [ACTOR] ${actor.id} | ${actor.activity} @ ${actor.location}`);
      }
  });
};

const runSimulation = () => {
  let state = createInitialState();
  let stepCount = 0;

  try {
    mockEvents.forEach((originalEvent) => {
      // Before processing, check gap for simulation
      // In a real engine, we'd have a tick loop. 
      // Here we simulate the "Check" by looking at the next event timestamp.
      
      const sequence = expandEvent(state, originalEvent);
      
      sequence.forEach(event => {
        const prevTime = state.currentTime;
        stepCount++;
        state = processEvent(state, event);
        logState(`Step ${stepCount}`, event, state, prevTime);
      });
    });
  } catch (e: any) {
    console.error(e.message);
  }
};

runSimulation();
