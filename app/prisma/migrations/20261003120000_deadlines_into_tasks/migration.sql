-- Deadlines merged into To-Do: every deadline is copied in as a task with its date, notes and done state.
-- Its category becomes a To-Do list (bill -> Bills, document -> Documents, subscription -> Subscriptions).
-- The deadlines table itself is left untouched as a safety copy; it can be dropped in a later migration.
INSERT INTO "tasks" ("id", "userId", "title", "notes", "list", "dueDate", "completed", "important", "createdAt", "updatedAt")
SELECT 'dl_' || d."id", d."userId", d."title", d."notes",
  CASE lower(trim(coalesce(d."category", '')))
    WHEN '' THEN 'Tasks'
    WHEN 'bill' THEN 'Bills' WHEN 'bills' THEN 'Bills'
    WHEN 'document' THEN 'Documents' WHEN 'documents' THEN 'Documents'
    WHEN 'subscription' THEN 'Subscriptions' WHEN 'subscriptions' THEN 'Subscriptions'
    ELSE initcap(trim(d."category"))
  END,
  d."dueDate", d."completed", false, d."createdAt", CURRENT_TIMESTAMP
FROM "deadlines" d
WHERE NOT EXISTS (SELECT 1 FROM "tasks" t WHERE t."id" = 'dl_' || d."id");
