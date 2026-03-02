export type EventType =
  | 'ISSUE_CREATED'      // Spawn box on Shared Table
  | 'PR_CREATED'         // Spawn PR box (or transform Issue) on Author Table
  | 'PR_UPDATED'         // Commit: Pulse/Grow PR box
  | 'REVIEW_REQUESTED'   // Author carries PR to Conveyor
  | 'REVIEWER_ASSIGNED'  // Visual cue only (no movement)
  | 'REVIEW_SUBMITTED'   // Reviewer walks to Conveyor, checks PR
  | 'PR_MERGED'          // Box exits Conveyor -> Archive
  | 'PR_CLOSED'          // Box disappears or moves to Trash
  // Internal Micro-Events
  | 'ACTOR_MOVE'         // Move actor to a location
  | 'ACTOR_ENTER'        // Actor enters the scene
  | 'ACTOR_EXIT'         // Actor leaves the scene
  | 'ITEM_PICKUP'        // Actor picks up an item
  | 'ITEM_DROP'          // Actor drops an item
  | 'WORK_SUSPEND'       // Save current context
  | 'WORK_RESUME'        // Restore previous context
  | 'CI_UPDATE';         // CI status change (Success/Failure)

export interface ReplayEvent {
  id: string;            // Unique Event ID
  timestamp: number;     // ISO Timestamp or relative offset
  type: EventType;
  actor: string;         // GitHub Username
  targetId: string;      // PR or Issue ID (e.g., "PR-123")
  payload: {
    title?: string;
    reviewResult?: 'COMMENT' | 'APPROVE' | 'REQUEST_CHANGES';
    linkedIssueId?: string;
    destination?: 'SHARED_TABLE' | 'AUTHOR_TABLE' | 'REVIEW_BELT' | 'CHANGES_BELT' | 'MERGE_ZONE' | 'GATE'; // For ACTOR_MOVE
    ciStatus?: 'SUCCESS' | 'FAILURE' | 'PENDING'; // For CI_UPDATE
    initialLocation?: 'SHARED_TABLE' | 'AUTHOR_TABLE' | 'REVIEW_BELT' | 'CHANGES_BELT'; // For Hydration
    initialStatus?: ItemState['status']; // For Hydration
    avatarUrl?: string; // For ACTOR_ENTER
    message?: string; // Thought bubble message
  };
}

export interface Position { x: number; y: number; }

export interface ActorState {
  id: string;            // Username
  isPresent: boolean;    // Is currently in the scene
  lastActiveTime: number;// For idle timeout logic
  location: 'SHARED_TABLE' | 'AUTHOR_TABLE' | 'REVIEW_BELT' | 'CHANGES_BELT' | 'MERGE_ZONE' | 'GATE'; // Logical location

  // Activity State
  activity: 'IDLE' | 'WORKING' | 'WALKING' | 'REVIEWING';
  targetId?: string;     // ID of item they are interacting with (or carrying)
  avatarUrl?: string;    // GitHub Avatar URL
  message?: string;      // Thought bubble message
  messageExpiresAt?: number; // Timestamp when message should disappear
  
  // Interruption Stack (Simplified to one level as per requirements)
  resumeContext?: {
    activity: ActorState['activity'];
    targetId?: string;
    location: ActorState['location'];
  };
}

export interface ItemState {
  id: string;            // "PR-123" or "ISSUE-45"
  type: 'ISSUE' | 'PR';
  title?: string;        // Display title
  status: 'OPEN' | 'REVIEW_PENDING' | 'CHANGES_REQUESTED' | 'APPROVED' | 'MERGED';

  // Location Authority
  location: 'SHARED_TABLE' | 'AUTHOR_TABLE' | 'REVIEW_BELT' | 'CHANGES_BELT' | 'MERGE_ZONE';
  owner: string;         // The primary author of the PR

  // Physical State
  carrier?: string;      // If defined, the item is being carried by this Actor
  commitCount: number;   // Semantic size metric (engine is headless)
}

export interface EngineState {
  currentTime: number;
  // Simulation Control
  phase: 'ACTIVE' | 'FAST_FORWARD';
  nextEventTime?: number; // The timestamp we are skipping towards

  actors: Record<string, ActorState>;
  items: Record<string, ItemState>;
  config: {
    idleTimeoutMs: number;
    fastForwardThresholdMs: number; // Configurable gap to trigger FF
  };
}
