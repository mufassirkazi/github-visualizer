export const events = [
  { time: 9, type: "pr_opened", prId: 1, author: "alice" },
  { time: 10, type: "commit", prId: 1, author: "alice" },
  { time: 20, type: "review_requested", prId: 1, reviewer: "bob" },
  { time: 30, type: "changes_requested", prId: 1, reviewer: "bob" },
  { time: 40, type: "commit", prId: 1, author: "alice" },
  { time: 50, type: "merged", prId: 1 },
];
