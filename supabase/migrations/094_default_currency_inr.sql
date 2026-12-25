-- New accounts and deals default to Indian Rupees. Only the column defaults
-- change: every currency already saved on an account or deal stays as it is.
-- An existing account that still holds the old 'USD' default can be switched
-- in Settings → Deals.
ALTER TABLE public.accounts ALTER COLUMN default_currency SET DEFAULT 'INR';
ALTER TABLE public.deals ALTER COLUMN currency SET DEFAULT 'INR';
