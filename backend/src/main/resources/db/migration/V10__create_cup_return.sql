-- Cups brought back to the counter, refunded in cash at the cup deposit of the stand: tied to the event, never to a sale.
CREATE TABLE cup_return (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES event (id),
    cups INT NOT NULL CHECK (cups > 0),
    cup_deposit_cents BIGINT NOT NULL CHECK (cup_deposit_cents > 0),
    returned_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- The report reads every cup return of an event.
CREATE INDEX cup_return_event_id_idx ON cup_return (event_id);
