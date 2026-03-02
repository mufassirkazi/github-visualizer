import { EngineState, ReplayEvent, ActorState, ItemState } from './types';

/**
 * ENGINE INVARIANTS
 * 
 * 1. Physical Causality:
 *    - Items cannot teleport. They must be carried by an actor to move between locations.
 *    - Actors cannot teleport. They must move via ACTOR_MOVE.
 *    - Interactions (Pickup, Drop, Work, Review) only happen if Actor and Item are at the same location.
 * 
 * 2. Actor Constraints:
 *    - An actor can only be in one location at a time.
 *    - An actor can only carry ONE item at a time.
 *    - An actor can only interact with ONE target at a time.
 * 
 * 3. Context Management:
 *    - WORK_SUSPEND must always be followed by WORK_RESUME (eventually).
 *    - WORK_RESUME can only happen if a context was suspended.
 * 
 * 4. Item Ownership:
 *    - A PR is owned by its author.
 *    - Only the owner can commit to the PR (PR_UPDATED).
 *    - Only the owner can request review (REVIEW_REQUESTED).
 *    - Any actor can review a PR (REVIEW_SUBMITTED), but they must be at the Conveyor.
 */

export const createInitialState = (): EngineState => ({
  currentTime: 0,
  phase: 'ACTIVE',
  actors: {},
  items: {},
  config: {
    idleTimeoutMs: 1000 * 60 * 30, // 30 minutes
    fastForwardThresholdMs: 1000 * 60 * 5, // 5 minutes
  },
});

const getOrCreateActor = (state: EngineState, actorId: string, timestamp: number): ActorState => {
  if (state.actors[actorId]) {
    return {
      ...state.actors[actorId],
      lastActiveTime: timestamp,
    };
  }
  return {
    id: actorId,
    isPresent: false, // Strict: Start invisible
    lastActiveTime: timestamp,
    location: 'GATE', // Strict: Start at Gate
    activity: 'IDLE',
  };
};

// Expands a high-level event into a sequence of micro-events if physical movement is required
export const expandEvent = (state: EngineState, event: ReplayEvent): ReplayEvent[] => {
  const item = event.targetId ? state.items[event.targetId] : undefined;
  
  // Strict: Don't assume AUTHOR_TABLE. Check state.
  const actor = state.actors[event.actor];
  const currentLoc = actor ? actor.location : 'GATE';
  
  // Note: We don't auto-inject ACTOR_ENTER here to respect the event stream's explicit lifecycle.
  // If an event requires presence but actor is missing, it will likely fail invariants in processEvent,
  // which is desired for strictness.
  // UPDATE: If actor is missing but we have an event, we MUST inject ACTOR_ENTER to prevent invisible actions.
  // This is a safety net for edge cases where normalization missed it or fast-forward skipped it.
  
  const sequence: ReplayEvent[] = [];
  
  if (!actor || !actor.isPresent) {
      if (event.type !== 'ACTOR_ENTER' && event.type !== 'ISSUE_CREATED') {
          // console.log(`[Engine] Auto-injecting ENTER for ${event.actor} at ${event.timestamp}`);
          // Force inject a move to GATE first if needed? No, ACTOR_ENTER sets loc to GATE.
          sequence.push({
              id: `auto-enter-${event.id}`,
              timestamp: event.timestamp - 2000, // Enter slightly before
              type: 'ACTOR_ENTER',
              actor: event.actor,
              targetId: '',
              payload: {}
          });
      }
  }

  if (event.type === 'PR_UPDATED' && item) {
    // Choreography:
    // 1. If item at CHANGES_BELT, go pick it up and bring to desk.
    // 2. If item is elsewhere (e.g. SHARED_TABLE), go pick it up and bring to desk.
    // 3. If item is at AUTHOR_TABLE but actor isn't, move actor there.
    // 4. If item is already at desk with actor, just work.
    
    // Check if actor is already carrying it
    const isCarrying = item.carrier === event.actor;

    if (isCarrying) {
        // Just go to desk and drop
        sequence.push(
            { ...event, type: 'ACTOR_MOVE', payload: { ...event.payload, destination: 'AUTHOR_TABLE' } },
            { ...event, type: 'ITEM_DROP' },
            event
        );
        return sequence;
    }

    // Item needs to be picked up and brought to desk
    if (item.location === 'CHANGES_BELT' || item.location === 'SHARED_TABLE' || item.location === 'REVIEW_BELT') {
      // Move to item location first
      if (currentLoc !== item.location) {
          sequence.push({ ...event, type: 'ACTOR_MOVE', payload: { ...event.payload, destination: item.location } });
      }
      // Pickup
      sequence.push({ ...event, type: 'ITEM_PICKUP' });
      // Move to desk
      sequence.push({ ...event, type: 'ACTOR_MOVE', payload: { ...event.payload, destination: 'AUTHOR_TABLE' } });
      // Drop
      sequence.push({ ...event, type: 'ITEM_DROP' });
      // Do work
      sequence.push(event);
      return sequence;
    }
    
    // Item is at AUTHOR_TABLE
    if (item.location === 'AUTHOR_TABLE') {
        // Move actor to desk if not there
        if (currentLoc !== 'AUTHOR_TABLE') {
            sequence.push({ ...event, type: 'ACTOR_MOVE', payload: { ...event.payload, destination: 'AUTHOR_TABLE' } });
        }
        sequence.push(event);
        return sequence;
    }
    
    // Fallback: Move to item location if not there
    if (item.location !== currentLoc) {
        sequence.push(
            { ...event, type: 'ACTOR_MOVE', payload: { ...event.payload, destination: item.location } },
            event
        );
        return sequence;
    }
  }

  if (event.type === 'REVIEW_REQUESTED' && item) {
    // Choreography:
    // 1. Go to item location
    // 2. Pick up
    // 3. Move to REVIEW_BELT
    // 4. Drop
    // 5. Return to desk
    
    // If item is already at REVIEW_BELT (e.g. re-request?), just update state
    if (item.location === 'REVIEW_BELT') {
        return [event];
    }
    
    const itemLoc = item.location;
    
    // Handle items at various locations (AUTHOR_TABLE, SHARED_TABLE, CHANGES_BELT)
    if (itemLoc === 'AUTHOR_TABLE' || itemLoc === 'SHARED_TABLE' || itemLoc === 'CHANGES_BELT') {
      if (currentLoc !== itemLoc) {
         sequence.push({ ...event, type: 'ACTOR_MOVE', payload: { ...event.payload, destination: itemLoc } });
      }
      
      // Add message to the first action (pickup)
      const pickupEvent = { ...event, type: 'ITEM_PICKUP' as const, payload: { ...event.payload, message: "Let me put this up for review" } };
      
      sequence.push(
        pickupEvent,
        { ...event, type: 'ACTOR_MOVE', payload: { ...event.payload, destination: 'REVIEW_BELT' } },
        { ...event, type: 'ITEM_DROP' },
        event,
        { ...event, type: 'ACTOR_MOVE', payload: { ...event.payload, destination: 'AUTHOR_TABLE' } }
      );
      return sequence;
    }
  }

  if (event.type === 'REVIEW_SUBMITTED') {
      
      // Check if busy (Working/Reviewing another thing)
      const isBusy = actor && (actor.activity === 'WORKING' || actor.activity === 'REVIEWING');
      
      if (isBusy) {
          sequence.push({ ...event, type: 'WORK_SUSPEND', payload: { ...event.payload } }); // Suspend context
          
          // If carrying something, drop it first (simple rule: one item at a time)
          const carryingItem = Object.values(state.items).find(i => i.carrier === event.actor);
          if (carryingItem) {
              sequence.push({ 
                  ...event, 
                  type: 'ITEM_DROP', 
                  targetId: carryingItem.id // Drop whatever they have
              });
          }
      }

      // Choreography:
      // 1. If at desk, go to REVIEW_BELT.
      // 2. If item is NOT at REVIEW_BELT (e.g. at AUTHOR_TABLE), go pick it up first.
      
      if (item && item.location !== 'REVIEW_BELT' && !item.carrier) {
          // Go pick up the item from its current location (e.g. AUTHOR_TABLE)
          if (currentLoc !== item.location) {
              sequence.push({
                  ...event, type: 'ACTOR_MOVE',
                  payload: { ...event.payload, destination: item.location }
              });
          }
          sequence.push({ ...event, type: 'ITEM_PICKUP', targetId: item.id });
          
          // Carry it to REVIEW_BELT
          sequence.push({
              ...event, type: 'ACTOR_MOVE',
              payload: { ...event.payload, destination: 'REVIEW_BELT' }
          });
          
          // Drop it on the belt
          sequence.push({ ...event, type: 'ITEM_DROP', targetId: item.id });
      } else if (item && item.carrier === event.actor) {
          // Already carrying it, just go to belt and drop
          sequence.push({
              ...event, type: 'ACTOR_MOVE',
              payload: { ...event.payload, destination: 'REVIEW_BELT' }
          });
          sequence.push({ ...event, type: 'ITEM_DROP', targetId: item.id });
      } else if (currentLoc !== 'REVIEW_BELT') {
          // Item is already at belt (or we don't know), just go there
          sequence.push({
              ...event, type: 'ACTOR_MOVE',
              payload: { ...event.payload, destination: 'REVIEW_BELT' }
          });
      }
      
      // Do the review
      sequence.push(event);

      if (event.payload.reviewResult === 'REQUEST_CHANGES') {
          // Move item to CHANGES_BELT
          // Wait, if review submitted, item is AT review belt.
          // We need to PICK IT UP, MOVE TO CHANGES BELT, DROP IT.
          sequence.push(
              { ...event, type: 'ITEM_PICKUP' },
              { ...event, type: 'ACTOR_MOVE', payload: { ...event.payload, destination: 'CHANGES_BELT' } },
              { ...event, type: 'ITEM_DROP' }
          );
      }

      // If interrupted, return and resume
      if (isBusy) {
          // Return to previous location
          // Note: If we moved to CHANGES_BELT, we are now there.
          // We need to move back to currentLoc.
          if (currentLoc !== 'REVIEW_BELT' && currentLoc !== 'CHANGES_BELT') {
             sequence.push({
                 ...event, type: 'ACTOR_MOVE',
                 payload: { ...event.payload, destination: currentLoc }
             });
          }
          sequence.push({ ...event, type: 'WORK_RESUME', payload: { ...event.payload } });
      } else {
          // If not busy, return to desk
          sequence.push({
              ...event, type: 'ACTOR_MOVE',
              payload: { ...event.payload, destination: 'AUTHOR_TABLE' }
          });
      }

      return sequence;
  }

  if (event.type === 'PR_CREATED' && event.payload.linkedIssueId) {
      const issueId = event.payload.linkedIssueId;
      const issue = state.items[issueId];
      
      // Only expand if issue is found and on shared table
      if (issue && issue.location === 'SHARED_TABLE') {
          if (currentLoc !== 'SHARED_TABLE') {
              sequence.push({
                  ...event, type: 'ACTOR_MOVE',
                  payload: { ...event.payload, destination: 'SHARED_TABLE' }
              });
          }
          sequence.push(
              { ...event, type: 'ITEM_PICKUP', targetId: issueId },
              { ...event, type: 'ACTOR_MOVE', payload: { ...event.payload, destination: 'AUTHOR_TABLE' } },
              { ...event, type: 'ITEM_DROP', targetId: issueId },
              event
          );
          return sequence;
      }
  }

  // PR_CREATED fresh (no issue)
  if (event.type === 'PR_CREATED' && !event.payload.linkedIssueId) {
      if (currentLoc !== 'AUTHOR_TABLE') {
          sequence.push(
              { ...event, type: 'ACTOR_MOVE', payload: { ...event.payload, destination: 'AUTHOR_TABLE' } },
              event
          );
          return sequence;
      }
  }

  if (event.type === 'PR_MERGED' && item) {
      // Move to item location, pick up, move to MERGE_ZONE, drop, merge
      const itemLoc = item.location;
      
      // Move to item location if not there
      if (currentLoc !== itemLoc && itemLoc !== 'MERGE_ZONE') {
          sequence.push({
              ...event, type: 'ACTOR_MOVE',
              payload: { ...event.payload, destination: itemLoc }
          });
      }
      
      // Pick up item (unless it's already at MERGE_ZONE or being carried)
      if (itemLoc !== 'MERGE_ZONE' && !item.carrier) {
          sequence.push({ ...event, type: 'ITEM_PICKUP' });
          
          // Move to MERGE_ZONE
          sequence.push({ 
              ...event, type: 'ACTOR_MOVE',
              payload: { ...event.payload, destination: 'MERGE_ZONE' } 
          });
          
          // Drop item
          sequence.push({ ...event, type: 'ITEM_DROP' });
      } else if (currentLoc !== 'MERGE_ZONE') {
          // Item is already at merge zone, just go there
          sequence.push({
              ...event, type: 'ACTOR_MOVE',
              payload: { ...event.payload, destination: 'MERGE_ZONE' }
          });
      }
      
      // Process the merge
      sequence.push(event);
      
      // Return to desk
      sequence.push({ ...event, type: 'ACTOR_MOVE', payload: { ...event.payload, destination: 'AUTHOR_TABLE' } });
      
      return sequence;
  }

  sequence.push(event);
  return sequence;
};

const assert = (condition: boolean, message: string) => {
    if (!condition) {
        throw new Error(`Engine Invariant Violated: ${message}`);
    }
};

export const processEvent = (state: EngineState, event: ReplayEvent): EngineState => {
  let phase: EngineState['phase'] = 'ACTIVE';
  
  if (state.currentTime > 0 && (event.timestamp - state.currentTime) > state.config.fastForwardThresholdMs) {
      phase = 'FAST_FORWARD';
  }

  const newState = { 
      ...state, 
      currentTime: event.timestamp,
      phase: 'ACTIVE' // Always active during event processing
  };

  const actor = getOrCreateActor(newState, event.actor, event.timestamp);
  newState.actors[actor.id] = actor;

  const getItem = (id: string) => newState.items[id];

  switch (event.type) {
    case 'ACTOR_ENTER': {
      actor.isPresent = true;
      actor.location = 'GATE';
      actor.activity = 'IDLE';
      if (event.payload.avatarUrl) {
          actor.avatarUrl = event.payload.avatarUrl;
      }
      break;
    }

    case 'ACTOR_EXIT': {
      actor.isPresent = false;
      actor.location = 'GATE';
      break;
    }

    case 'ACTOR_MOVE': {
      if (event.payload.destination) {
        actor.location = event.payload.destination;
        actor.activity = 'WALKING'; 
      }
      break;
    }

    case 'ITEM_PICKUP': {
      const item = getItem(event.targetId);
      assert(!!item, `Item ${event.targetId} must exist for pickup`);
      assert(item.location === actor.location, `Actor ${actor.id} at ${actor.location} cannot pickup item ${item.id} at ${item.location}`);
      assert(!item.carrier, `Item ${item.id} is already carried by ${item.carrier}`);
      
      const alreadyCarrying = Object.values(newState.items).find(i => i.carrier === actor.id);
      assert(!alreadyCarrying, `Actor ${actor.id} is already carrying ${alreadyCarrying?.id}`);

      if (item && item.location === actor.location) {
        item.carrier = actor.id;
        item.location = actor.location; 
        actor.targetId = item.id;
        actor.activity = 'WORKING'; 
      }
      break;
    }

    case 'ITEM_DROP': {
      const item = getItem(event.targetId);
      assert(!!item, `Item ${event.targetId} must exist for drop`);
      assert(item.carrier === actor.id, `Actor ${actor.id} cannot drop item ${item.id} they are not carrying`);

      if (item && item.carrier === actor.id) {
        item.carrier = undefined;
        item.location = actor.location;
        actor.targetId = undefined;
        actor.activity = 'IDLE';
      }
      break;
    }

    case 'WORK_SUSPEND': {
        assert(!actor.resumeContext, `Actor ${actor.id} already has a suspended context`);
        actor.resumeContext = {
            activity: actor.activity,
            targetId: actor.targetId,
            location: actor.location
        };
        actor.activity = 'IDLE';
        actor.targetId = undefined;
        break;
    }

    case 'WORK_RESUME': {
        assert(!!actor.resumeContext, `Actor ${actor.id} has no context to resume`);
        if (actor.resumeContext) {
            actor.activity = actor.resumeContext.activity;
            actor.targetId = actor.resumeContext.targetId;
            actor.resumeContext = undefined;
        }
        break;
    }

    case 'ISSUE_CREATED': {
      const item: ItemState = {
        id: event.targetId,
        type: 'ISSUE',
        status: 'OPEN',
        location: 'SHARED_TABLE',
        owner: '',
        commitCount: 0,
      };
      newState.items[item.id] = item;
      break;
    }

    case 'PR_CREATED': {
      if (event.payload.linkedIssueId) {
        const issue = getItem(event.payload.linkedIssueId);
        if (issue) {
            delete newState.items[issue.id];
        }
      }

      const item: ItemState = {
        id: event.targetId,
        type: 'PR',
        title: event.payload.title,
        status: event.payload.initialStatus || 'OPEN',
        location: event.payload.initialLocation || 'AUTHOR_TABLE',
        owner: actor.id,
        commitCount: 1,
      };
      newState.items[item.id] = item;
      
      // If hydrating (initial state), don't set actor activity
      if (!event.payload.initialStatus) {
          actor.activity = 'WORKING';
          actor.targetId = item.id;
          
          // Inject Message
          actor.message = `Working on ${item.title || item.id}`;
          actor.messageExpiresAt = newState.currentTime + 8000;
      }
      break;
    }

    case 'PR_UPDATED': {
      const item = getItem(event.targetId);
      if (!item) break;
      
      assert(item.location === actor.location, `Actor ${actor.id} cannot update PR ${item.id} from different location`);

      if (item.location === 'AUTHOR_TABLE') {
          item.commitCount += 1;
          item.status = 'OPEN'; 
          actor.activity = 'WORKING';
          actor.targetId = item.id;
          
          // Inject Message
          actor.message = `Working on ${item.title || item.id}`;
          actor.messageExpiresAt = newState.currentTime + 8000;
      }
      break;
    }

    case 'REVIEW_REQUESTED': {
      const item = getItem(event.targetId);
      if (!item) break;
      assert(item.location === 'REVIEW_BELT', `PR ${item.id} must be at REVIEW_BELT for review request`);
      item.status = 'REVIEW_PENDING';
      break;
    }

    case 'REVIEW_SUBMITTED': {
      const item = getItem(event.targetId);
      if (!item) break;

      assert(actor.location === 'REVIEW_BELT', `Actor ${actor.id} must be at REVIEW_BELT to submit review`);
      assert(item.location === 'REVIEW_BELT', `Item ${item.id} must be at REVIEW_BELT to be reviewed`);

      actor.activity = 'REVIEWING';
      actor.targetId = item.id;
      
      // Inject Message
      actor.message = `Reviewing ${item.owner}'s work`;
      actor.messageExpiresAt = newState.currentTime + 8000;

      if (event.payload.reviewResult === 'REQUEST_CHANGES') {
        item.status = 'CHANGES_REQUESTED';
        // Wait, if changes requested, item should move to CHANGES_BELT
        // But processEvent is atomic.
        // Let's rely on expandEvent to move it?
        // Or move it here?
        // Plan: expandEvent handles the move.
        // But wait, expandEvent for REVIEW_SUBMITTED doesn't seem to move item to CHANGES_BELT yet.
        // Let's fix expandEvent to include the move if result is REQUEST_CHANGES.
      } else if (event.payload.reviewResult === 'APPROVE') {
        item.status = 'APPROVED';
      }
      break;
    }

    case 'PR_MERGED': {
      const item = getItem(event.targetId);
      if (!item) break;
      item.status = 'MERGED';
      item.location = 'MERGE_ZONE'; // Ensure it snaps to zone if not already there via move
      break;
    }
  }

  // Post-process: Sync item locations if carried
  Object.values(newState.items).forEach(item => {
    if (item.carrier) {
      const carrier = newState.actors[item.carrier];
      if (carrier) {
        item.location = carrier.location;
      }
    }
  });

  // Handle Message Injection
  if (event.payload.message) {
      actor.message = event.payload.message;
      actor.messageExpiresAt = newState.currentTime + 8000; // Show for 8 seconds
  }

  return newState;
};
