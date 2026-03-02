import { createInitialState, processEvent, expandEvent } from './engine';
import { ReplayEvent, EngineState } from './types';

const mockEvents: ReplayEvent[] = [
  // 1. Alice creates PR-101
  {
    id: '1', timestamp: 1000, type: 'PR_CREATED', actor: 'alice', targetId: 'PR-101', payload: {}
  },
  // 2. Alice requests review (PR moves to Conveyor)
  {
    id: '2', timestamp: 2000, type: 'REVIEW_REQUESTED', actor: 'alice', targetId: 'PR-101', payload: {}
  },
  // 3. Bob creates PR-200 (Bob is working)
  {
    id: '3', timestamp: 3000, type: 'PR_CREATED', actor: 'bob', targetId: 'PR-200', payload: {}
  },
  // 4. Bob reviews PR-101 (Request Changes) - Interruption
  {
    id: '4', timestamp: 4000, type: 'REVIEW_SUBMITTED', actor: 'bob', targetId: 'PR-101', payload: { reviewResult: 'REQUEST_CHANGES' }
  },
  // 5. Bob continues working on PR-200
  {
    id: '5', timestamp: 5000, type: 'PR_UPDATED', actor: 'bob', targetId: 'PR-200', payload: {}
  },
  // 6. Alice updates PR-101 (Retrieves from Conveyor, Commits)
  {
    id: '6', timestamp: 6000, type: 'PR_UPDATED', actor: 'alice', targetId: 'PR-101', payload: {}
  },
  // 7. Alice requests review again
  {
    id: '7', timestamp: 7000, type: 'REVIEW_REQUESTED', actor: 'alice', targetId: 'PR-101', payload: {}
  },
  // 8. Carol (IDLE) reviews PR-101 (Approve)
  {
    id: '8', timestamp: 8000, type: 'REVIEW_SUBMITTED', actor: 'carol', targetId: 'PR-101', payload: { reviewResult: 'APPROVE' }
  }
];

const logState = (step: string, event: ReplayEvent, state: EngineState) => {
  console.log(`\n--- ${step}: ${event.type} (by ${event.actor}) ---`);
  
  // Log Actors
  ['alice', 'bob', 'carol'].forEach(id => {
      const actor = state.actors[id];
      if (actor) {
          console.log(`  [ACTOR] ${id.padEnd(5)} | Loc: ${actor.location.padEnd(12)} | Activity: ${actor.activity.padEnd(10)} | Target: ${actor.targetId || 'None'}`);
      }
  });

  // Log Items
  ['PR-101', 'PR-200'].forEach(id => {
      const item = state.items[id];
      if (item) {
          console.log(`  [ITEM]  ${id} | Status: ${item.status.padEnd(17)} | Loc: ${item.location.padEnd(12)} | Carrier: ${item.carrier || 'None'}`);
      }
  });
};

const runSimulation = () => {
  let state = createInitialState();
  let stepCount = 0;

  try {
    mockEvents.forEach((originalEvent) => {
      const sequence = expandEvent(state, originalEvent);
      
      sequence.forEach(event => {
        stepCount++;
        state = processEvent(state, event);
        logState(`Step ${stepCount}`, event, state);
      });
    });
  } catch (e: any) {
    console.error("\n!!!!!!!!!!! INVARIANT VIOLATION !!!!!!!!!!!");
    console.error(e.message);
    console.error("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    process.exit(1);
  }
};

runSimulation();
