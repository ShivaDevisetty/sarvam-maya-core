-- The colour palette work removes purple from the UI. Expense categories and accounts saved with one of the three
-- old purple swatches move to their replacements in lib/expenseIcons.tsx (same slot in the picker).
UPDATE "expense_categories" SET "color" = CASE lower("color") WHEN '#6d4df0' THEN '#5b6b7f' WHEN '#b56bff' THEN '#c2185b' WHEN '#8b5cff' THEN '#b0763a' END
  WHERE lower("color") IN ('#6d4df0', '#b56bff', '#8b5cff');
UPDATE "expense_accounts" SET "color" = CASE lower("color") WHEN '#6d4df0' THEN '#5b6b7f' WHEN '#b56bff' THEN '#c2185b' WHEN '#8b5cff' THEN '#b0763a' END
  WHERE lower("color") IN ('#6d4df0', '#b56bff', '#8b5cff');

-- AlterTable
ALTER TABLE "expense_accounts" ALTER COLUMN "color" SET DEFAULT '#5b6b7f';

-- AlterTable
ALTER TABLE "expense_categories" ALTER COLUMN "color" SET DEFAULT '#5b6b7f';

