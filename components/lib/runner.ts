import { createInitialState, processEvent, expandEvent } from './engine';
import { ReplayEvent, EngineState } from './types';

const mockEvents: ReplayEvent[] = [
  // Setup: PR-101 created by Alice, needs review
  {
    id: 'setup-1', timestamp: 1000, type: 'PR_CREATED', actor: 'alice', targetId: 'PR-101', payload: {}
  },
  {
    id: 'setup-2', timestamp: 2000, type: 'REVIEW_REQUESTED', actor: 'alice', targetId: 'PR-101', payload: {}
  },
  
  // Scenario: Bob starts working on his own PR-200
  {
    id: 'work-1', timestamp: 3000, type: 'PR_CREATED', actor: 'bob', targetId: 'PR-200', payload: { title: 'Bob Feature' }
  },
  {
    id: 'work-2', timestamp: 4000, type: 'PR_UPDATED', actor: 'bob', targetId: 'PR-200', payload: {}
  },

  // Interruption: Bob reviews PR-101
  {
    id: 'interrupt-1', timestamp: 5000, type: 'REVIEW_SUBMITTED', actor: 'bob', targetId: 'PR-101', payload: { reviewResult: 'APPROVE' }
  },

  // Resume: Bob continues working on PR-200 (next commit)
  {
    id: 'work-3', timestamp: 6000, type: 'PR_UPDATED', actor: 'bob', targetId: 'PR-200', payload: {}
  }
];

const logState = (step: string, event: ReplayEvent, state: EngineState) => {
  console.log(`\n--- ${step}: ${event.type} (by ${event.actor}) ---`);
  
  // Log Bob's State specifically
  const bob = state.actors['bob'];
  if (bob) {
      console.log(`  [ACTOR] bob | Loc: ${bob.location} | Activity: ${bob.activity} | Target: ${bob.targetId || 'None'}`);
      if (bob.resumeContext) {
          console.log(`     -> Saved Context: Activity=${bob.resumeContext.activity}, Target=${bob.resumeContext.targetId}`);
      }
  }

  // Log Item locations
  const pr101 = state.items['PR-101'];
  const pr200 = state.items['PR-200'];
  if (pr101) console.log(`  [ITEM] PR-101 | Status: ${pr101.status} | Loc: ${pr101.location}`);
  if (pr200) console.log(`  [ITEM] PR-200 | Status: ${pr200.status} | Loc: ${pr200.location}`);
};

const runSimulation = () => {
  let state = createInitialState();
  let stepCount = 0;

  mockEvents.forEach((originalEvent) => {
    const sequence = expandEvent(state, originalEvent);
    
    sequence.forEach(event => {
      stepCount++;
      state = processEvent(state, event);
      logState(`Step ${stepCount}`, event, state);
    });
  });
};

runSimulation();
