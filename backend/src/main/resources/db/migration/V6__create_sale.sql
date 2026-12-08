-- A sale keeps the names and prices it was paid at: the menu of the event may not be read to price it again.
CREATE TABLE sale (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES event (id),
    cups INT NOT NULL CHECK (cups >= 0),
    cup_deposit_cents BIGINT NOT NULL CHECK (cup_deposit_cents >= 0),
    payment_method VARCHAR(10) NOT NULL CHECK (payment_method IN ('CASH', 'CARD')),
    paid_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX sale_event_id_idx ON sale (event_id);

CREATE TABLE sale_line (
    sale_id UUID NOT NULL REFERENCES sale (id),
    position INT NOT NULL,
    item_name VARCHAR(40) NOT NULL,
    price_cents BIGINT NOT NULL CHECK (price_cents > 0),
    quantity INT NOT NULL CHECK (quantity > 0),
    PRIMARY KEY (sale_id, position)
);
