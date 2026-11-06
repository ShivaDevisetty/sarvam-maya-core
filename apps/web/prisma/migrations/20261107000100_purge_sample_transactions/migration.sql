-- One-time clean-up: Spending's placeholder transactions were tagged "sample" so they could be found and removed once
-- real data went in. Only rows carrying that tag are deleted; untagged transactions, whatever their date, are kept.
DELETE FROM "expense_transactions" WHERE 'sample' = ANY("tags");
