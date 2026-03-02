import { ReplayEvent } from './types';

// Helper to generate timestamps relative to a start time (08:00:00)
const START_TIME = new Date('2023-01-01T08:00:00Z').getTime();
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const t = (hours: number, minutes: number) => START_TIME + (hours - 8) * HOUR + minutes * MINUTE;

export const DEMO_EVENTS: ReplayEvent[] = [
  // --- 08:00: SETUP ---
  // Create 10 Issues on Shared Table
  { id: 'issue-1', timestamp: t(8, 0), type: 'ISSUE_CREATED', actor: 'system', targetId: 'ISSUE-1', payload: { title: 'Feature A' } },
  { id: 'issue-2', timestamp: t(8, 0), type: 'ISSUE_CREATED', actor: 'system', targetId: 'ISSUE-2', payload: { title: 'Bugfix B' } },
  { id: 'issue-3', timestamp: t(8, 0), type: 'ISSUE_CREATED', actor: 'system', targetId: 'ISSUE-3', payload: { title: 'Refactor C' } },
  { id: 'issue-4', timestamp: t(8, 0), type: 'ISSUE_CREATED', actor: 'system', targetId: 'ISSUE-4', payload: { title: 'Docs D' } },
  { id: 'issue-5', timestamp: t(8, 0), type: 'ISSUE_CREATED', actor: 'system', targetId: 'ISSUE-5', payload: { title: 'Test E' } },
  { id: 'issue-6', timestamp: t(8, 0), type: 'ISSUE_CREATED', actor: 'system', targetId: 'ISSUE-6', payload: { title: 'Style F' } },
  { id: 'issue-7', timestamp: t(8, 0), type: 'ISSUE_CREATED', actor: 'system', targetId: 'ISSUE-7', payload: { title: 'API G' } },
  { id: 'issue-8', timestamp: t(8, 0), type: 'ISSUE_CREATED', actor: 'system', targetId: 'ISSUE-8', payload: { title: 'DB H' } },
  { id: 'issue-9', timestamp: t(8, 0), type: 'ISSUE_CREATED', actor: 'system', targetId: 'ISSUE-9', payload: { title: 'Auth I' } },
  { id: 'issue-10', timestamp: t(8, 0), type: 'ISSUE_CREATED', actor: 'system', targetId: 'ISSUE-10', payload: { title: 'Log J' } },

  // --- 09:00: MORNING RUSH ---
  // Everyone enters
  { id: 'enter-alice', timestamp: t(9, 0), type: 'ACTOR_ENTER', actor: 'alice', targetId: '', payload: {} },
  { id: 'enter-bob', timestamp: t(9, 0), type: 'ACTOR_ENTER', actor: 'bob', targetId: '', payload: {} },
  { id: 'enter-carol', timestamp: t(9, 0), type: 'ACTOR_ENTER', actor: 'carol', targetId: '', payload: {} },
  { id: 'enter-dave', timestamp: t(9, 0), type: 'ACTOR_ENTER', actor: 'dave', targetId: '', payload: {} },
  { id: 'enter-eve', timestamp: t(9, 0), type: 'ACTOR_ENTER', actor: 'eve', targetId: '', payload: {} },
  { id: 'enter-frank', timestamp: t(9, 0), type: 'ACTOR_ENTER', actor: 'frank', targetId: '', payload: {} },

  // 09:05: 5 Actors pick up issues -> Create PRs
  // Correct Flow: Move to Shared -> Pickup -> Move to Desk -> Create PR
  
  // Alice
  { id: 'alice-shared', timestamp: t(9, 1), type: 'ACTOR_MOVE', actor: 'alice', targetId: '', payload: { destination: 'SHARED_TABLE' } },
  { id: 'pr-1', timestamp: t(9, 5), type: 'PR_CREATED', actor: 'alice', targetId: 'PR-101', payload: { title: 'Feature A', linkedIssueId: 'ISSUE-1' } },
  
  // Bob
  { id: 'bob-shared', timestamp: t(9, 1), type: 'ACTOR_MOVE', actor: 'bob', targetId: '', payload: { destination: 'SHARED_TABLE' } },
  { id: 'pr-2', timestamp: t(9, 6), type: 'PR_CREATED', actor: 'bob', targetId: 'PR-102', payload: { title: 'Bugfix B', linkedIssueId: 'ISSUE-2' } },
  
  // Carol
  { id: 'carol-shared', timestamp: t(9, 1), type: 'ACTOR_MOVE', actor: 'carol', targetId: '', payload: { destination: 'SHARED_TABLE' } },
  { id: 'pr-3', timestamp: t(9, 7), type: 'PR_CREATED', actor: 'carol', targetId: 'PR-103', payload: { title: 'Refactor C', linkedIssueId: 'ISSUE-3' } },
  
  // Dave
  { id: 'dave-shared', timestamp: t(9, 1), type: 'ACTOR_MOVE', actor: 'dave', targetId: '', payload: { destination: 'SHARED_TABLE' } },
  { id: 'pr-4', timestamp: t(9, 8), type: 'PR_CREATED', actor: 'dave', targetId: 'PR-104', payload: { title: 'Docs D', linkedIssueId: 'ISSUE-4' } },
  
  // Eve
  { id: 'eve-shared', timestamp: t(9, 1), type: 'ACTOR_MOVE', actor: 'eve', targetId: '', payload: { destination: 'SHARED_TABLE' } },
  { id: 'pr-5', timestamp: t(9, 9), type: 'PR_CREATED', actor: 'eve', targetId: 'PR-105', payload: { title: 'Test E', linkedIssueId: 'ISSUE-5' } },

  // Frank just goes to desk (no issue yet)
  { id: 'frank-desk', timestamp: t(9, 1), type: 'ACTOR_MOVE', actor: 'frank', targetId: '', payload: { destination: 'AUTHOR_TABLE' } },

  // 09:30: Everyone works (updates)
  // PR_UPDATED will trigger move to desk if not there
  { id: 'up-1', timestamp: t(9, 30), type: 'PR_UPDATED', actor: 'alice', targetId: 'PR-101', payload: {} },
  { id: 'up-2', timestamp: t(9, 31), type: 'PR_UPDATED', actor: 'bob', targetId: 'PR-102', payload: {} },
  { id: 'up-3', timestamp: t(9, 32), type: 'PR_UPDATED', actor: 'carol', targetId: 'PR-103', payload: {} },
  { id: 'up-4', timestamp: t(9, 33), type: 'PR_UPDATED', actor: 'dave', targetId: 'PR-104', payload: {} },
  { id: 'up-5', timestamp: t(9, 34), type: 'PR_UPDATED', actor: 'eve', targetId: 'PR-105', payload: {} },

  // --- 10:00: REVIEW GRIDLOCK ---
  // 3 PRs go to Review Belt
  { id: 'req-1', timestamp: t(10, 0), type: 'REVIEW_REQUESTED', actor: 'alice', targetId: 'PR-101', payload: {} },
  { id: 'req-2', timestamp: t(10, 1), type: 'REVIEW_REQUESTED', actor: 'bob', targetId: 'PR-102', payload: {} },
  { id: 'req-3', timestamp: t(10, 2), type: 'REVIEW_REQUESTED', actor: 'carol', targetId: 'PR-103', payload: {} },

  // 10:15: Circular Reviews (Interruption)
  // Alice reviews Bob's PR (Changes)
  { id: 'rev-1', timestamp: t(10, 15), type: 'REVIEW_SUBMITTED', actor: 'alice', targetId: 'PR-102', payload: { reviewResult: 'REQUEST_CHANGES' } },
  // Bob reviews Carol's PR (Approve)
  { id: 'rev-2', timestamp: t(10, 20), type: 'REVIEW_SUBMITTED', actor: 'bob', targetId: 'PR-103', payload: { reviewResult: 'APPROVE' } },
  // Carol reviews Alice's PR (Changes)
  { id: 'rev-3', timestamp: t(10, 25), type: 'REVIEW_SUBMITTED', actor: 'carol', targetId: 'PR-101', payload: { reviewResult: 'REQUEST_CHANGES' } },

  // 11:00: Dave and Eve submit PRs
  { id: 'req-4', timestamp: t(11, 0), type: 'REVIEW_REQUESTED', actor: 'dave', targetId: 'PR-104', payload: {} },
  { id: 'req-5', timestamp: t(11, 1), type: 'REVIEW_REQUESTED', actor: 'eve', targetId: 'PR-105', payload: {} },

  // 11:30: Frank (was idle/working on nothing) reviews Dave's PR (Changes)
  { id: 'rev-4', timestamp: t(11, 30), type: 'REVIEW_SUBMITTED', actor: 'frank', targetId: 'PR-104', payload: { reviewResult: 'REQUEST_CHANGES' } },

  // --- 12:00: LUNCH GAP (FAST FORWARD) ---
  // Everyone exits
  // Move to Gate -> Exit
  { id: 'exit-walk-1', timestamp: t(12, 0), type: 'ACTOR_MOVE', actor: 'alice', targetId: '', payload: { destination: 'GATE' } },
  { id: 'exit-all-1', timestamp: t(12, 1), type: 'ACTOR_EXIT', actor: 'alice', targetId: '', payload: {} },
  
  { id: 'exit-walk-2', timestamp: t(12, 0), type: 'ACTOR_MOVE', actor: 'bob', targetId: '', payload: { destination: 'GATE' } },
  { id: 'exit-all-2', timestamp: t(12, 1), type: 'ACTOR_EXIT', actor: 'bob', targetId: '', payload: {} },
  
  { id: 'exit-walk-3', timestamp: t(12, 0), type: 'ACTOR_MOVE', actor: 'carol', targetId: '', payload: { destination: 'GATE' } },
  { id: 'exit-all-3', timestamp: t(12, 1), type: 'ACTOR_EXIT', actor: 'carol', targetId: '', payload: {} },
  
  { id: 'exit-walk-4', timestamp: t(12, 0), type: 'ACTOR_MOVE', actor: 'dave', targetId: '', payload: { destination: 'GATE' } },
  { id: 'exit-all-4', timestamp: t(12, 1), type: 'ACTOR_EXIT', actor: 'dave', targetId: '', payload: {} },
  
  { id: 'exit-walk-5', timestamp: t(12, 0), type: 'ACTOR_MOVE', actor: 'eve', targetId: '', payload: { destination: 'GATE' } },
  { id: 'exit-all-5', timestamp: t(12, 1), type: 'ACTOR_EXIT', actor: 'eve', targetId: '', payload: {} },
  
  { id: 'exit-walk-6', timestamp: t(12, 0), type: 'ACTOR_MOVE', actor: 'frank', targetId: '', payload: { destination: 'GATE' } },
  { id: 'exit-all-6', timestamp: t(12, 1), type: 'ACTOR_EXIT', actor: 'frank', targetId: '', payload: {} },

  // GAP -> 13:00

  // --- 13:00: AFTERNOON FIXES ---
  // Everyone returns
  { id: 'ret-1', timestamp: t(13, 0), type: 'ACTOR_ENTER', actor: 'alice', targetId: '', payload: {} },
  { id: 'ret-2', timestamp: t(13, 0), type: 'ACTOR_ENTER', actor: 'bob', targetId: '', payload: {} },
  { id: 'ret-3', timestamp: t(13, 0), type: 'ACTOR_ENTER', actor: 'carol', targetId: '', payload: {} },
  { id: 'ret-4', timestamp: t(13, 0), type: 'ACTOR_ENTER', actor: 'dave', targetId: '', payload: {} },
  { id: 'ret-5', timestamp: t(13, 0), type: 'ACTOR_ENTER', actor: 'eve', targetId: '', payload: {} },
  { id: 'ret-6', timestamp: t(13, 0), type: 'ACTOR_ENTER', actor: 'frank', targetId: '', payload: {} },
  
  // They will walk to their desks automatically on next action or we can force it
  // Let's let PR_UPDATED pull them to desk if needed, or specific moves.
  // Actually, retrieval requires walking to Changes Belt.
  
  // 13:15: Retrieval from Changes Belt
  // Alice fixes PR-101 (Engine handles: Walk to Changes -> Pickup -> Walk to Desk -> Drop -> Update)
  { id: 'fix-1', timestamp: t(13, 15), type: 'PR_UPDATED', actor: 'alice', targetId: 'PR-101', payload: {} },
  // Bob fixes PR-102
  { id: 'fix-2', timestamp: t(13, 20), type: 'PR_UPDATED', actor: 'bob', targetId: 'PR-102', payload: {} },
  // Dave fixes PR-104
  { id: 'fix-3', timestamp: t(13, 25), type: 'PR_UPDATED', actor: 'dave', targetId: 'PR-104', payload: {} },

  // 14:00: Re-requests
  { id: 'rereq-1', timestamp: t(14, 0), type: 'REVIEW_REQUESTED', actor: 'alice', targetId: 'PR-101', payload: {} },
  { id: 'rereq-2', timestamp: t(14, 1), type: 'REVIEW_REQUESTED', actor: 'bob', targetId: 'PR-102', payload: {} },
  { id: 'rereq-3', timestamp: t(14, 2), type: 'REVIEW_REQUESTED', actor: 'dave', targetId: 'PR-104', payload: {} },

  // 14:30: Approvals
  { id: 'app-1', timestamp: t(14, 30), type: 'REVIEW_SUBMITTED', actor: 'carol', targetId: 'PR-101', payload: { reviewResult: 'APPROVE' } },
  { id: 'app-2', timestamp: t(14, 35), type: 'REVIEW_SUBMITTED', actor: 'alice', targetId: 'PR-102', payload: { reviewResult: 'APPROVE' } },
  { id: 'app-3', timestamp: t(14, 40), type: 'REVIEW_SUBMITTED', actor: 'frank', targetId: 'PR-104', payload: { reviewResult: 'APPROVE' } },
  { id: 'app-4', timestamp: t(14, 45), type: 'REVIEW_SUBMITTED', actor: 'frank', targetId: 'PR-105', payload: { reviewResult: 'APPROVE' } }, // Eve's was pending

  // --- 15:00: MASS MERGE ---
  { id: 'merge-1', timestamp: t(15, 0), type: 'PR_MERGED', actor: 'alice', targetId: 'PR-101', payload: {} },
  { id: 'merge-2', timestamp: t(15, 5), type: 'PR_MERGED', actor: 'bob', targetId: 'PR-102', payload: {} },
  { id: 'merge-3', timestamp: t(15, 10), type: 'PR_MERGED', actor: 'carol', targetId: 'PR-103', payload: {} }, // Was already approved
  { id: 'merge-4', timestamp: t(15, 15), type: 'PR_MERGED', actor: 'dave', targetId: 'PR-104', payload: {} },
  
  // Eve's PR-105 stays open (approved but not merged) or merged? Let's merge it too.
  { id: 'merge-5', timestamp: t(15, 20), type: 'PR_MERGED', actor: 'eve', targetId: 'PR-105', payload: {} },

  // 16:00: End of Day - Walk to Gate -> Exit
  { id: 'exit-walk-fin-1', timestamp: t(16, 0), type: 'ACTOR_MOVE', actor: 'alice', targetId: '', payload: { destination: 'GATE' } },
  { id: 'exit-fin-1', timestamp: t(16, 1), type: 'ACTOR_EXIT', actor: 'alice', targetId: '', payload: {} },
  
  { id: 'exit-walk-fin-2', timestamp: t(16, 0), type: 'ACTOR_MOVE', actor: 'bob', targetId: '', payload: { destination: 'GATE' } },
  { id: 'exit-fin-2', timestamp: t(16, 1), type: 'ACTOR_EXIT', actor: 'bob', targetId: '', payload: {} },
  
  { id: 'exit-walk-fin-3', timestamp: t(16, 0), type: 'ACTOR_MOVE', actor: 'carol', targetId: '', payload: { destination: 'GATE' } },
  { id: 'exit-fin-3', timestamp: t(16, 1), type: 'ACTOR_EXIT', actor: 'carol', targetId: '', payload: {} },
  
  { id: 'exit-walk-fin-4', timestamp: t(16, 0), type: 'ACTOR_MOVE', actor: 'dave', targetId: '', payload: { destination: 'GATE' } },
  { id: 'exit-fin-4', timestamp: t(16, 1), type: 'ACTOR_EXIT', actor: 'dave', targetId: '', payload: {} },
  
  { id: 'exit-walk-fin-5', timestamp: t(16, 0), type: 'ACTOR_MOVE', actor: 'eve', targetId: '', payload: { destination: 'GATE' } },
  { id: 'exit-fin-5', timestamp: t(16, 1), type: 'ACTOR_EXIT', actor: 'eve', targetId: '', payload: {} },
  
  { id: 'exit-walk-fin-6', timestamp: t(16, 0), type: 'ACTOR_MOVE', actor: 'frank', targetId: '', payload: { destination: 'GATE' } },
  { id: 'exit-fin-6', timestamp: t(16, 1), type: 'ACTOR_EXIT', actor: 'frank', targetId: '', payload: {} },
];
