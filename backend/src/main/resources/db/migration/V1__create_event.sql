CREATE TABLE event (
    id UUID PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    date DATE NOT NULL,
    cash_float_cents BIGINT NOT NULL CHECK (cash_float_cents >= 0),
    volunteer_access_code VARCHAR(6) NOT NULL,
    status VARCHAR(20) NOT NULL
);
