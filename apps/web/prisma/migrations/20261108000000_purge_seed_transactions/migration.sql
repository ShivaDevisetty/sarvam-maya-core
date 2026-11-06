-- One-time clean-up of the admin's starter transactions from prisma/expenseSeedData.ts, which weren't tagged "sample".
-- A row goes only when it matches one of the seed's 25 rows exactly: type, description, merchant, amount, currency and
-- the name of the account it was paid from, on the admin's own data. Anything entered by hand differs in at least one of
-- those and stays. Accounts, categories and budgets stay; balances and totals are worked out from the transactions
-- (only an opening balance is stored), so nothing else needs fixing.
DELETE FROM "expense_transactions" t
USING "expense_accounts" a, "users" u, (VALUES
  ('EXPENSE',  'Charger cable', 'Best Buy',       'USD', 24.99,   'Amex Gold'),
  ('EXPENSE',  'Weekly shop',   'Walmart',        'USD', 84.50,   'Chase Checking'),
  ('EXPENSE',  'Spotify',       'Spotify',        'USD', 10.99,   'Amex Gold'),
  ('EXPENSE',  'Rent',          'Landlord',       'USD', 650.00,  'Chase Checking'),
  ('INCOME',   'Salary',        'Employer',       'USD', 2200.00, 'Chase Checking'),
  ('EXPENSE',  'Dinner out',    'Mezze',          'USD', 48.50,   'Amex Gold'),
  ('EXPENSE',  'Coffee',        'Starbucks',      'USD', 5.25,    'Cash (USD)'),
  ('EXPENSE',  'Gym',           'Planet Fitness', 'USD', 24.99,   'Amex Gold'),
  ('EXPENSE',  'Weekly shop',   'Walmart',        'USD', 92.40,   'Chase Checking'),
  ('EXPENSE',  'Flights',       'United',         'USD', 260.00,  'Amex Gold'),
  ('EXPENSE',  'Groceries',     'Walmart',        'USD', 98.50,   'Chase Checking'),
  ('EXPENSE',  'Petrol',        'Shell',          'INR', 1800.00, 'HDFC Savings'),
  ('EXPENSE',  'Groceries',     'Reliance Fresh', 'INR', 3200.00, 'HDFC Savings'),
  ('EXPENSE',  'Family dinner', 'Paradise',       'INR', 2400.00, 'ICICI Credit'),
  ('EXPENSE',  'Electricity',   'TSSPDCL',        'INR', 1650.00, 'HDFC Savings'),
  ('INCOME',   'Freelance',     'Client',         'INR', 18000.00,'HDFC Savings'),
  ('EXPENSE',  'Groceries',     'More',           'INR', 2800.00, 'HDFC Savings'),
  ('EXPENSE',  'Petrol',        'IOC',            'INR', 1950.00, 'HDFC Savings'),
  ('EXPENSE',  'Groceries',     'Reliance',       'INR', 3400.00, 'HDFC Savings'),
  ('EXPENSE',  'Diwali gifts',  'Local',          'INR', 4500.00, 'Cash (INR)'),
  ('TRANSFER', 'Card payment',  NULL,             'USD', 150.00,  'Chase Checking')
) AS s("type", "description", "merchant", "currency", "amount", "account")
WHERE t."accountId" = a."id"
  AND t."userId" = u."id" AND u."role" = 'ADMIN'
  AND a."name" = s."account"
  AND t."type"::text = s."type"
  AND t."description" = s."description"
  AND t."merchant" IS NOT DISTINCT FROM s."merchant"
  AND t."currency"::text = s."currency"
  AND t."amount" = s."amount";
