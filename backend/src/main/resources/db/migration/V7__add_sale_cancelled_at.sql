-- A cancelled sale is not deleted: it stays with everything it held, and the time it was cancelled at.
ALTER TABLE sale ADD COLUMN cancelled_at TIMESTAMP WITH TIME ZONE;
