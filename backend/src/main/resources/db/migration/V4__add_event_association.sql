-- Nothing is in production yet: an event without an association cannot exist, so local databases are reset rather than migrated.
ALTER TABLE event ADD COLUMN association_id UUID NOT NULL;

CREATE INDEX event_association_id_date_idx ON event (association_id, date);
