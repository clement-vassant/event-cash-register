-- NONE means the stand of the event has no payment terminal: it takes cash only.
ALTER TABLE event ADD COLUMN payment_terminal VARCHAR(10) NOT NULL DEFAULT 'AVAILABLE' CHECK (payment_terminal IN ('AVAILABLE', 'NONE'));
