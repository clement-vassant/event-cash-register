package com.massbath.eventcashregister.domain.error

class NothingToPay : RejectedException("An empty order has nothing to pay.")

// The phone draws a new sale id for each order: the same id with another order is a bug of a phone, never a replay.
class SaleAlreadyRecorded : ConflictException("Another order was already paid under this sale id.")
