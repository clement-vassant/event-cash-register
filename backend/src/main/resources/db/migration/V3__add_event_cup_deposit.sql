-- 0 means the stand of the event does not lend cups.
ALTER TABLE event ADD COLUMN cup_deposit_cents BIGINT NOT NULL DEFAULT 0 CHECK (cup_deposit_cents >= 0);
