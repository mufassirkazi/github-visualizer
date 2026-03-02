import { ReplayEvent, EventType, ItemState } from './types';

interface RawData {
  issues: any[];
  backlogIssues: any[]; // New field
  prs: any[];
  date: string;
}

const determineInitialState = (pr: any, targetDate: string): { status: ItemState['status'], location: ItemState['location'] } => {
    // Basic heuristic: check PR state relative to targetDate
    // This is a simplified version. For full accuracy we'd need to replay history up to 00:00.
    // Here we assume if it's open, it's at author table or review belt.
    
    // For now, default to OPEN at AUTHOR_TABLE if we can't easily determine.
    // If it has reviews before today, maybe it's in review?
    // Let's keep it simple: OPEN @ AUTHOR_TABLE.
    // If it was merged before today, it wouldn't be active (unless we're replaying history from way back, but we only fetch recent events?)
    // Actually, if it was created before today, it starts on the board.
    
    // Enhanced Logic:
    // If PR is open and has requested reviewers or reviews -> REVIEW_BELT
    // If PR has changes requested -> CHANGES_BELT
    // Else -> SHARED_TABLE (Backlog/Open)
    
    // We need to look at the latest state of the PR *before* today?
    // The `pr` object passed here is the CURRENT state from API.
    // Ideally we should look at timeline events, but we don't have them here easily without extra fetch complexity in this function.
    // However, `pr` object has `requested_reviewers`, `state`, `reviews` (if we passed them).
    // The `pr` passed to this function is the raw PR object from `fetchGithubData`'s `detailedPRs`.
    
    // Safety check for properties
    const reviewers = pr.requested_reviewers || [];
    const reviews = pr.reviews || [];
    
    const isReview = reviewers.length > 0;
    const hasReviews = reviews.length > 0;
    
    // Check for Changes Requested
    const lastReview = hasReviews ? reviews[reviews.length - 1] : null;
    const changesRequested = lastReview && lastReview.state === 'CHANGES_REQUESTED';
    const approved = lastReview && lastReview.state === 'APPROVED';

    if (changesRequested) {
        return { status: 'CHANGES_REQUESTED', location: 'CHANGES_BELT' };
    }
    
    if (approved || isReview || hasReviews) {
        return { status: 'REVIEW_PENDING', location: 'REVIEW_BELT' };
    }

    // Default for existing open PRs -> Shared Table (Backlog)
    return { status: 'OPEN', location: 'SHARED_TABLE' };
};

export const normalizeGithubData = (data: RawData): ReplayEvent[] => {
  const events: ReplayEvent[] = [];
  const targetDate = data.date;
  const startOfDayTime = new Date(`${targetDate}T00:00:00Z`).getTime();
  const endOfDayTime = new Date(`${targetDate}T23:59:59Z`).getTime();
  const actors = new Set<string>();
  const actorAvatars: Record<string, string> = {};

  const addEvent = (timestamp: string | undefined, type: EventType, actor: string | undefined, targetId: string, payload: any) => {
      // Skip if no actor or no timestamp
      if (!actor || !timestamp) return;
      
      const ts = new Date(timestamp).getTime();
      // Skip invalid timestamps or timestamps outside target date
      if (isNaN(ts)) return;
      if (ts < startOfDayTime || ts > endOfDayTime) return;
      
      const eventId = `${type}-${targetId}-${ts}-${Math.random().toString(36).substr(2, 5)}`;
      
      events.push({
          id: eventId,
          timestamp: ts,
          type,
          actor,
          targetId,
          payload
      });
  };
  
  // Helper to capture avatar
  const captureAvatar = (user: any) => {
      if (user && user.login && user.avatar_url) {
          actorAvatars[user.login] = user.avatar_url;
      }
  };

  // 0. Backlog Issues (Inject at start of day)
  if (data.backlogIssues) {
      data.backlogIssues.forEach((issue, index) => {
          // Inject slightly staggered to avoid collision logic issues if any, though engine handles pile.
          // Use startOfDayTime.
          // Normalize actor ID to prevent duplicates
          const actor = (issue.user?.login || 'ghost').toLowerCase();
          
          events.push({
              id: `backlog-issue-${issue.number}`,
              timestamp: startOfDayTime, // All at 00:00
              type: 'ISSUE_CREATED',
              actor: 'system', // System event, but payload might need owner? 
              // Actually ISSUE_CREATED actor is 'system'.
              targetId: `ISSUE-${issue.number}`,
              payload: { title: issue.title }
          });
      });
  }

  // 1. Issues (Created Today)
  data.issues.forEach(issue => {
      captureAvatar(issue.user);
      const actor = (issue.user?.login || 'ghost').toLowerCase();
      addEvent(issue.created_at, 'ISSUE_CREATED', actor, `ISSUE-${issue.number}`, { title: issue.title });
  });

  // 2. PRs
  data.prs.forEach(pr => {
      captureAvatar(pr.user);
      const prId = `PR-${pr.number}`;
      const createdAt = new Date(pr.created_at).getTime();
      
      // Hydration: If created before today, inject "Creation" at start of day with initial state
      if (createdAt < startOfDayTime) {
          const { status, location } = determineInitialState(pr, targetDate);
          
          // Inject special PR_CREATED at 00:00:00
          events.push({
              id: `hydrate-${prId}`,
              timestamp: startOfDayTime,
              type: 'PR_CREATED',
              actor: pr.user?.login || 'ghost',
              targetId: prId,
              payload: { 
                  title: pr.title, 
                  linkedIssueId: null,
                  initialStatus: status,
                  initialLocation: location
              }
          });
          // Note: We don't add actor to 'actors' set here to avoid spawning them if they don't act today.
      } else {
          // Created Today
          // Try to find linked issue from body
          let linkedIssueId = null;
          if (pr.body) {
              const match = pr.body.match(/(?:close|closes|closed|fix|fixes|fixed|resolve|resolves|resolved)\s+#(\d+)/i);
              if (match) {
                  linkedIssueId = `ISSUE-${match[1]}`;
              }
          }
          
          addEvent(pr.created_at, 'PR_CREATED', pr.user?.login, prId, { title: pr.title, linkedIssueId });
      }
      
      // Commits
      pr.commits.forEach((commit: any) => {
          captureAvatar(commit.author); // GitHub API commit author structure might differ, usually commit.author is the git user, commit.committer is git committer. 
          // The top level commit object often has 'author' and 'committer' which are GitHub User objects with login/avatar_url.
          // Let's check if 'author' exists on the top level commit object (not commit.commit.author).
          if (commit.author) captureAvatar(commit.author);
          
          addEvent(commit.commit.author.date, 'PR_UPDATED', commit.author?.login || commit.commit.author.name, prId, {});
      });
      
      // Reviews
      pr.reviews.forEach((review: any) => {
          captureAvatar(review.user);
          let result = 'COMMENT';
          if (review.state === 'APPROVED') result = 'APPROVE';
          if (review.state === 'CHANGES_REQUESTED') result = 'REQUEST_CHANGES';
          
          addEvent(review.submitted_at, 'REVIEW_SUBMITTED', review.user?.login, prId, { reviewResult: result });
      });
      
      // Merge
      if (pr.merged_at) {
          captureAvatar(pr.merged_by);
          addEvent(pr.merged_at, 'PR_MERGED', pr.merged_by?.login || pr.user?.login, prId, {});
      }
  });

  // Sort by time
  events.sort((a, b) => a.timestamp - b.timestamp);

  // 3. Generate REVIEW_REQUESTED events for PRs that have reviewers assigned
  // This happens when someone requests a review on GitHub
  data.prs.forEach(pr => {
      const prId = `PR-${pr.number}`;
      const createdAt = new Date(pr.created_at).getTime();
      
      // If PR has requested_reviewers and was created today, generate REVIEW_REQUESTED
      // For PRs with reviews, the first review triggers the "in review" state
      const hasRequestedReviewers = pr.requested_reviewers && pr.requested_reviewers.length > 0;
      const hasReviews = pr.reviews && pr.reviews.length > 0;
      
      if (createdAt >= startOfDayTime && (hasRequestedReviewers || hasReviews)) {
          // Use first commit time after creation or creation time + 30min as the review request time
          const firstCommitAfterCreate = (pr.commits || [])
              .map((c: any) => new Date(c.commit.author.date).getTime())
              .filter((t: number) => t > createdAt)
              .sort((a: number, b: number) => a - b)[0];
          
          const firstReviewTime = hasReviews 
              ? new Date(pr.reviews[0].submitted_at).getTime() 
              : null;
          
          // Request review happens before the first review, after some commits
          const reviewRequestTime = firstCommitAfterCreate 
              ? firstCommitAfterCreate + 5 * 60 * 1000 // 5 min after first commit
              : (firstReviewTime ? firstReviewTime - 10 * 60 * 1000 : createdAt + 30 * 60 * 1000);
          
          events.push({
              id: `review-requested-${prId}`,
              timestamp: reviewRequestTime,
              type: 'REVIEW_REQUESTED',
              actor: pr.user?.login || 'ghost',
              targetId: prId,
              payload: {}
          });
      }
  });

  // Re-sort with REVIEW_REQUESTED events
  events.sort((a, b) => a.timestamp - b.timestamp);

  // 3.5 Choreography Enrichment (Smart Sequencing)
  // Group events by PR to analyze flow and fill gaps
  const prEvents: Record<string, ReplayEvent[]> = {};
  events.forEach(e => {
      if (e.targetId.startsWith('PR-')) {
          if (!prEvents[e.targetId]) prEvents[e.targetId] = [];
          prEvents[e.targetId].push(e);
      }
  });

  Object.entries(prEvents).forEach(([prId, prEventList]) => {
      // Sort by time
      prEventList.sort((a, b) => a.timestamp - b.timestamp);
      
      for (let i = 0; i < prEventList.length - 1; i++) {
          const current = prEventList[i];
          const next = prEventList[i+1];
          
          // Case 1: PR_UPDATED (Commit) -> REVIEW_SUBMITTED (Review)
          // If a commit is followed by a review, it implies the PR was put up for review.
          if (current.type === 'PR_UPDATED' && next.type === 'REVIEW_SUBMITTED') {
              // Inject REVIEW_REQUESTED
              // Place it halfway between, or 5 mins after commit
              const timestamp = Math.min(next.timestamp - 60 * 1000, current.timestamp + 5 * 60 * 1000);
              
              // Only inject if there isn't already one in between (check global events list? or just assume gaps)
              // Since we are iterating the sparse list, we assume gap.
              
              events.push({
                  id: `auto-review-req-${prId}-${timestamp}`,
                  timestamp,
                  type: 'REVIEW_REQUESTED',
                  actor: current.actor, // The author requests it
                  targetId: prId,
                  payload: {}
              });
          }
          
          // Case 2: PR_CREATED -> REVIEW_SUBMITTED (Review) without explicit request
          if (current.type === 'PR_CREATED' && next.type === 'REVIEW_SUBMITTED') {
               const timestamp = Math.min(next.timestamp - 60 * 1000, current.timestamp + 5 * 60 * 1000);
               events.push({
                  id: `auto-review-req-init-${prId}-${timestamp}`,
                  timestamp,
                  type: 'REVIEW_REQUESTED',
                  actor: current.actor,
                  targetId: prId,
                  payload: {}
              });
          }
      }
  });
  
  // Re-sort again with injected events
  events.sort((a, b) => a.timestamp - b.timestamp);

  // 4. Inject Lifecycle & Movement (Only for actors who ACT today)
  // We need to group by actor to determine entry/exit times and first actions
  const actorTimelines: Record<string, { times: number[], firstEventType: EventType, firstTargetId: string }> = {};
  events.forEach(e => {
      // Skip hydration events for actor presence (they are system-like)
      if (e.id.startsWith('hydrate-')) return;
      if (e.id.startsWith('backlog-')) return;
      if (e.type === 'ISSUE_CREATED' && e.actor === 'system') return;

      if (!actorTimelines[e.actor]) {
          actorTimelines[e.actor] = { 
              times: [], 
              firstEventType: e.type, 
              firstTargetId: e.targetId 
          };
      }
      actorTimelines[e.actor].times.push(e.timestamp);
  });

  const enrichedEvents: ReplayEvent[] = [...events];

  Object.entries(actorTimelines).forEach(([actor, data]) => {
      const { times, firstEventType, firstTargetId } = data;
      if (times.length === 0) return;
      
      const firstTime = Math.min(...times);
      const lastTime = Math.max(...times);
      
      // Enter 2 mins before first action
      const enterTime = Math.max(startOfDayTime, firstTime - 2 * 60 * 1000);
      
      enrichedEvents.push({
          id: `enter-${actor}`,
          timestamp: enterTime,
          type: 'ACTOR_ENTER',
          actor,
          targetId: '',
          payload: {
              avatarUrl: actorAvatars[actor]
          }
      });
      
      // Determine where actor should go after entering based on first action
      let initialDestination: 'SHARED_TABLE' | 'AUTHOR_TABLE' | 'REVIEW_BELT' = 'AUTHOR_TABLE';
      
      if (firstEventType === 'REVIEW_SUBMITTED') {
          initialDestination = 'REVIEW_BELT';
      } else if (firstEventType === 'ISSUE_CREATED') {
          initialDestination = 'SHARED_TABLE';
      }
      // For PR_CREATED/PR_UPDATED, default to AUTHOR_TABLE (desk) which is already the default
      
      // Add movement from GATE to initial destination
      enrichedEvents.push({
          id: `initial-move-${actor}`,
          timestamp: enterTime + 1000, // 1 second after entering
          type: 'ACTOR_MOVE',
          actor,
          targetId: '',
          payload: {
              destination: initialDestination
          }
      });
      
      // Exit 2 mins after last action - first move to gate
      enrichedEvents.push({
          id: `exit-walk-${actor}`,
          timestamp: lastTime + 1 * 60 * 1000,
          type: 'ACTOR_MOVE',
          actor,
          targetId: '',
          payload: {
              destination: 'GATE'
          }
      });
      
      enrichedEvents.push({
          id: `exit-${actor}`,
          timestamp: lastTime + 2 * 60 * 1000,
          type: 'ACTOR_EXIT',
          actor,
          targetId: '',
          payload: {}
      });
  });
  
  // Re-sort with lifecycle events
  enrichedEvents.sort((a, b) => a.timestamp - b.timestamp);

  // 5. Pass through all events
  const finalEvents: ReplayEvent[] = [...enrichedEvents];
  
  // 6. Inject End of Day Event
  // This ensures the timeline always shows the full day range, even if no events happen late.
  // It also forces the fast-forward logic to run until 23:59:59.
  finalEvents.push({
      id: 'end-of-day',
      timestamp: new Date(`${targetDate}T23:59:59Z`).getTime(),
      type: 'ACTOR_EXIT', // Dummy event
      actor: 'system',
      targetId: '',
      payload: {}
  });

  // Debug: Log event summary
  console.log('[Normalizer] Generated Events Summary:');
  console.log('  Total events:', finalEvents.length);
  const eventTypeCounts: Record<string, number> = {};
  finalEvents.forEach(e => {
      eventTypeCounts[e.type] = (eventTypeCounts[e.type] || 0) + 1;
  });
  console.log('  By type:', eventTypeCounts);
  console.log('  Actors:', Object.keys(actorTimelines));
  console.log('  Sample events (first 10):', finalEvents.slice(0, 10).map(e => ({ 
      type: e.type, 
      actor: e.actor, 
      target: e.targetId,
      time: new Date(e.timestamp).toISOString()
  })));

  return finalEvents;
};
