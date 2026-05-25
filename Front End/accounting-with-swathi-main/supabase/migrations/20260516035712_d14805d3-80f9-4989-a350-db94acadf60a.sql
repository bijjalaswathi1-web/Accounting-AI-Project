ALTER TABLE public.profiles ALTER COLUMN default_currency SET DEFAULT 'INR';
UPDATE public.profiles SET default_currency = 'INR' WHERE default_currency = 'USD';