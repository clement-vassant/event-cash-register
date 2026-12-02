ALTER TABLE event ADD CONSTRAINT event_status_check CHECK (status IN ('IN_PREPARATION', 'OPEN', 'CLOSED'));

-- Optimistic locking: each saved change of an event increments its version.
ALTER TABLE event ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

CREATE TABLE menu_item (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES event (id),
    position INT NOT NULL,
    name VARCHAR(40) NOT NULL,
    category VARCHAR(10) NOT NULL CHECK (category IN ('DRINK', 'FOOD')),
    price_cents BIGINT NOT NULL CHECK (price_cents > 0),
    served_in_cup BOOLEAN NOT NULL,
    sold_out BOOLEAN NOT NULL DEFAULT FALSE
);

-- [jooq ignore start]
-- jOOQ's codegen parser does not know indexes on expressions; the generated tables do not need it.
-- Two items of a menu cannot share a name, whatever its case: the till would show them as one.
CREATE UNIQUE INDEX menu_item_event_name_key ON menu_item (event_id, lower(name));
-- [jooq ignore stop]
