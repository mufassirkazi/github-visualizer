import { ReplayEvent, EventType } from './types';

export type NarrativePhase =
  | {
      type: 'WORK';
      actor: string;
      startTime: number;
      endTime: number;
      commitCount: number;
    }
  | {
      type: 'REVIEW';
      actor: string;
      time: number;
      result: 'APPROVE' | 'REQUEST_CHANGES' | 'COMMENT';
    }
  | {
      type: 'MERGED';
      actor: string;
      time: number;
    };

export interface PRNarrative {
  prId: string;
  title: string; // Added title
  author: string;
  reviewers: Set<string>; 
  phases: NarrativePhase[];
  createdTime: number;
  linkedIssueId?: string;
  initialState?: {
      location: 'SHARED_TABLE' | 'AUTHOR_TABLE' | 'REVIEW_BELT' | 'CHANGES_BELT';
      status: string;
  };
}

// Helper to group events
const groupEventsByPR = (events: ReplayEvent[]) => {
  const groups: Record<string, ReplayEvent[]> = {};
  events.forEach(e => {
    if (e.targetId.startsWith('PR-')) {
      if (!groups[e.targetId]) groups[e.targetId] = [];
      groups[e.targetId].push(e);
    }
  });
  return groups;
};

export const buildPRNarratives = (events: ReplayEvent[]): PRNarrative[] => {
  const groups = groupEventsByPR(events);
  const narratives: PRNarrative[] = [];

  Object.entries(groups).forEach(([prId, prEvents]) => {
    // Sort by timestamp
    prEvents.sort((a, b) => a.timestamp - b.timestamp);

    const creationEvent = prEvents.find(e => e.type === 'PR_CREATED');
    // If no creation event (e.g. hydrated), try to infer author from first update
    const author = creationEvent?.actor || prEvents[0]?.actor || 'ghost';
    const title = creationEvent?.payload?.title || prId;
    
    const narrative: PRNarrative = {
      prId,
      title,
      author,
      reviewers: new Set(),
      phases: [],
      createdTime: creationEvent?.timestamp || prEvents[0].timestamp,
      linkedIssueId: creationEvent?.payload?.linkedIssueId,
      initialState: creationEvent?.id.startsWith('hydrate-') ? {
          location: creationEvent.payload.initialLocation || 'AUTHOR_TABLE',
          status: creationEvent.payload.initialStatus || 'OPEN'
      } : undefined
    };

    let currentWorkPhase: NarrativePhase & { type: 'WORK' } | null = null;

    prEvents.forEach(e => {
      // Track reviewers
      if (e.type === 'REVIEW_SUBMITTED') {
        narrative.reviewers.add(e.actor);
      }

      if (e.type === 'PR_UPDATED') {
        // If we have an active work phase by the same actor, extend it
        // But if it's a different actor (co-author?), start new? Assuming author for now.
        // Also check if we should split based on time gap?
        // For simplicity: consecutive commits by author = one phase.
        if (currentWorkPhase && currentWorkPhase.actor === e.actor && (e.timestamp - currentWorkPhase.endTime < 60 * 60 * 1000)) {
             currentWorkPhase.endTime = e.timestamp;
             currentWorkPhase.commitCount++;
        } else {
            // Start new work phase
            if (currentWorkPhase) {
                narrative.phases.push(currentWorkPhase);
            }
            currentWorkPhase = {
                type: 'WORK',
                actor: e.actor,
                startTime: e.timestamp,
                endTime: e.timestamp,
                commitCount: 1
            };
        }
      } else if (e.type === 'REVIEW_SUBMITTED') {
          // End current work phase if exists
          if (currentWorkPhase) {
              narrative.phases.push(currentWorkPhase);
              currentWorkPhase = null;
          }
          
          narrative.phases.push({
              type: 'REVIEW',
              actor: e.actor,
              time: e.timestamp,
              result: e.payload.reviewResult || 'COMMENT'
          });
      } else if (e.type === 'PR_MERGED') {
          if (currentWorkPhase) {
              narrative.phases.push(currentWorkPhase);
              currentWorkPhase = null;
          }
          narrative.phases.push({
              type: 'MERGED',
              actor: e.actor,
              time: e.timestamp
          });
      }
    });

    // Push final work phase
    if (currentWorkPhase) {
        narrative.phases.push(currentWorkPhase);
    }

    // Post-process phases to infer REQUEST_CHANGES from context
    for (let i = 0; i < narrative.phases.length - 1; i++) {
        const current = narrative.phases[i];
        const next = narrative.phases[i+1];
        
        if (current.type === 'REVIEW' && current.result === 'COMMENT' && next.type === 'WORK') {
            // Heuristic: If author does work after a comment, treat it as changes requested
            current.result = 'REQUEST_CHANGES';
        }
    }

    narratives.push(narrative);
  });

  return narratives;
};

export const expandNarrativesToReplayEvents = (narratives: PRNarrative[], otherEvents: ReplayEvent[] = []): ReplayEvent[] => {
    const outputEvents: ReplayEvent[] = [...otherEvents];
    
    // Helper to add event
    const add = (e: ReplayEvent) => outputEvents.push(e);
    const createEvent = (time: number, type: EventType, actor: string, targetId: string, payload: any = {}): ReplayEvent => ({
        id: `gen-${type}-${targetId}-${time}-${Math.random().toString(36).substr(2,4)}`,
        timestamp: time,
        type,
        actor,
        targetId,
        payload
    });

    // Helper to generate move sequence with time constraints
    const addMoveSequence = (
        targetTime: number, 
        minTime: number, 
        actor: string, 
        source: string, 
        dest: string, 
        itemId: string,
        msg?: string
    ): number => { // Returns endTime of sequence
        let available = targetTime - minTime;
        if (available < 100) available = 100; 
        
        let start = targetTime - 4000;
        const duration = 4000;
        
        if (start < minTime) {
            start = minTime;
        }
        
        const s = duration / 4;
        
        const t1 = start;
        const t2 = start + s;
        const t3 = start + s * 2;
        const t4 = start + s * 3;
        
        add(createEvent(t1, 'ACTOR_MOVE', actor, '', { destination: source }));
        add(createEvent(t2, 'ITEM_PICKUP', actor, itemId, msg ? { message: msg } : {}));
        add(createEvent(t3, 'ACTOR_MOVE', actor, '', { destination: dest }));
        add(createEvent(t4, 'ITEM_DROP', actor, itemId));
        
        return t4;
    };

    narratives.forEach(narrative => {
        const { prId, author } = narrative;
        let itemLocation: 'SHARED_TABLE' | 'AUTHOR_TABLE' | 'REVIEW_BELT' | 'CHANGES_BELT' | 'MERGE_ZONE' = 'AUTHOR_TABLE';
        let lastEventTime = narrative.createdTime; // Track last interaction with this PR
        
        // Handle Creation / Initial Pickup
        if (!narrative.initialState) {
            const createTime = narrative.createdTime;
            let source = 'AUTHOR_TABLE';
            if (narrative.linkedIssueId) {
                source = 'SHARED_TABLE';
            }
            
            if (source === 'SHARED_TABLE') {
                const issueId = narrative.linkedIssueId!;
                const issueEvent = otherEvents.find(e => e.targetId === issueId && e.type === 'ISSUE_CREATED');
                const issueTime = issueEvent ? issueEvent.timestamp : (createTime - 60 * 60 * 1000); 
                
                addMoveSequence(createTime, issueTime, author, 'SHARED_TABLE', 'AUTHOR_TABLE', issueId);
            } else {
                add(createEvent(createTime - 1000, 'ACTOR_MOVE', author, '', { destination: 'AUTHOR_TABLE' }));
            }
            
            add(createEvent(createTime, 'PR_CREATED', author, prId, { 
                title: narrative.title, 
                linkedIssueId: narrative.linkedIssueId 
            }));
            itemLocation = 'AUTHOR_TABLE';
            lastEventTime = createTime;
        } else {
            add(createEvent(narrative.createdTime, 'PR_CREATED', author, prId, {
                initialStatus: narrative.initialState.status,
                initialLocation: narrative.initialState.location
            } as any));
            itemLocation = narrative.initialState.location;
            lastEventTime = narrative.createdTime;
        }

        // Process Phases
        narrative.phases.forEach((phase, index) => {
            if (phase.type === 'WORK') {
                // Ensure actor is at desk
                let currentSimTime = phase.startTime;
                
                // If PR is not at desk, fetch it
                if (itemLocation !== 'AUTHOR_TABLE') {
                    const sequenceEnd = addMoveSequence(phase.startTime, lastEventTime, phase.actor, itemLocation, 'AUTHOR_TABLE', prId);
                    currentSimTime = Math.max(phase.startTime, sequenceEnd + 100);
                    itemLocation = 'AUTHOR_TABLE';
                } else {
                    add(createEvent(Math.max(lastEventTime, phase.startTime - 2000), 'ACTOR_MOVE', phase.actor, '', { destination: 'AUTHOR_TABLE' }));
                }
                
                const interval = (phase.endTime - phase.startTime) / Math.max(1, phase.commitCount);
                for(let i=0; i<phase.commitCount; i++) {
                    add(createEvent(currentSimTime + i * interval, 'PR_UPDATED', phase.actor, prId));
                }
                
                const duration = phase.endTime - phase.startTime;
                lastEventTime = currentSimTime + duration;
                
                // If next phase is REVIEW, move to belt
                const nextPhase = narrative.phases[index + 1];
                if (nextPhase && nextPhase.type === 'REVIEW') {
                    const tPickup = lastEventTime + 1000;
                    const tMove = tPickup + 2000;
                    const tDrop = tMove + 1000;
                    const tReturn = tDrop + 1000;
                    
                    add(createEvent(tPickup, 'ITEM_PICKUP', phase.actor, prId, { message: "Ready for review" }));
                    add(createEvent(tMove, 'ACTOR_MOVE', phase.actor, '', { destination: 'REVIEW_BELT' }));
                    add(createEvent(tDrop, 'ITEM_DROP', phase.actor, prId));
                    add(createEvent(tReturn, 'ACTOR_MOVE', phase.actor, '', { destination: 'AUTHOR_TABLE' }));
                    
                    itemLocation = 'REVIEW_BELT';
                    lastEventTime = tReturn;
                }
            }
            
            if (phase.type === 'REVIEW') {
                let currentSimTime = phase.time;
                
                // Ensure item is at REVIEW_BELT (if missed by previous logic)
                if (itemLocation !== 'REVIEW_BELT') {
                    const mover = author; 
                    const sequenceEnd = addMoveSequence(phase.time, lastEventTime, mover, itemLocation, 'REVIEW_BELT', prId, "Putting up for review");
                    
                    currentSimTime = Math.max(phase.time, sequenceEnd + 100);
                    
                    // Return to desk
                    add(createEvent(currentSimTime + 100, 'ACTOR_MOVE', mover, '', { destination: 'AUTHOR_TABLE' }));
                    
                    itemLocation = 'REVIEW_BELT';
                    lastEventTime = currentSimTime + 100; // Update lastEventTime
                }

                // Reviewer goes to Review Belt
                const tReviewerMove = Math.max(lastEventTime, currentSimTime - 2000);
                add(createEvent(tReviewerMove, 'ACTOR_MOVE', phase.actor, '', { destination: 'REVIEW_BELT' }));
                
                const tReview = Math.max(tReviewerMove + 2000, currentSimTime); 
                add(createEvent(tReview, 'REVIEW_SUBMITTED', phase.actor, prId, { reviewResult: phase.result }));
                
                lastEventTime = tReview;
                
                if (phase.result === 'REQUEST_CHANGES') {
                    add(createEvent(lastEventTime + 1000, 'ITEM_PICKUP', phase.actor, prId));
                    add(createEvent(lastEventTime + 3000, 'ACTOR_MOVE', phase.actor, '', { destination: 'CHANGES_BELT' }));
                    add(createEvent(lastEventTime + 4000, 'ITEM_DROP', phase.actor, prId));
                    itemLocation = 'CHANGES_BELT';
                    lastEventTime = lastEventTime + 4000;
                }
            }
            
            if (phase.type === 'MERGED') {
                let currentSimTime = phase.time;
                // Always force move sequence to MERGE_ZONE for visibility, even if logic thinks it's there
                const sequenceEnd = addMoveSequence(phase.time, lastEventTime, phase.actor, itemLocation, 'MERGE_ZONE', prId, "Deploying to Production");
                currentSimTime = Math.max(phase.time, sequenceEnd + 100);
                itemLocation = 'MERGE_ZONE';
                
                add(createEvent(currentSimTime, 'PR_MERGED', phase.actor, prId));
                lastEventTime = currentSimTime;
            }
        });
    });
    
    // Generate Lifecycle Events
    const actorTimelines: Record<string, number[]> = {};
    outputEvents.forEach(e => {
        if (!e.actor || e.actor === 'system' || e.actor === 'ghost') return;
        
        // Ignore hydration events for entry calculation (they are in the past)
        if (e.type === 'PR_CREATED' && e.payload.initialStatus) return;
        
        if (!actorTimelines[e.actor]) actorTimelines[e.actor] = [];
        actorTimelines[e.actor].push(e.timestamp);
    });

    Object.entries(actorTimelines).forEach(([actor, times]) => {
        const min = Math.min(...times);
        const max = Math.max(...times);
        
        add(createEvent(min - 2 * 60 * 1000, 'ACTOR_ENTER', actor, '', {}));
        
        const exitWalkTime = max + 1 * 60 * 1000;
        const exitTime = max + 2 * 60 * 1000;
        
        add(createEvent(exitWalkTime, 'ACTOR_MOVE', actor, '', { destination: 'GATE' }));
        add(createEvent(exitTime, 'ACTOR_EXIT', actor, '', {}));
    });
    
    // Sort final events
    outputEvents.sort((a, b) => a.timestamp - b.timestamp);
    return outputEvents;
};
