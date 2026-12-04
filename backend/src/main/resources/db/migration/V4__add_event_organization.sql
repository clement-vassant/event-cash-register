-- Nothing is in production yet: an event without an organization cannot exist, so local databases are reset rather than migrated.
ALTER TABLE event ADD COLUMN organization_id UUID NOT NULL;

CREATE INDEX event_organization_id_date_idx ON event (organization_id, date);
