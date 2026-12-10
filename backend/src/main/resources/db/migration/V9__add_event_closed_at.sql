-- Closing the stand is final: a closed event keeps the time of the server its stand was closed at, and only a closed event has one.
ALTER TABLE event ADD COLUMN closed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE event DROP CONSTRAINT event_status_check;
ALTER TABLE event ADD CONSTRAINT event_status_check CHECK (status IN ('IN_PREPARATION', 'OPEN', 'CLOSED'));
ALTER TABLE event ADD CONSTRAINT event_closed_at_check CHECK ((status = 'CLOSED') = (closed_at IS NOT NULL));
