package com.massbath.eventcashregister.domain.error

class NothingToPay : RejectedException("An empty order has nothing to pay.")

// The phone draws a new sale id for each order: the same id with another order is a bug of a phone, never a replay.
class SaleAlreadyRecorded : ConflictException("Another order was already paid under this sale id.")

// Cancelled by a volunteer or by the organizer from a list no longer up to date: in practice nobody cancels the same sale
// at the same time, so the sale needs no version to tell it.
class SaleAlreadyCancelled : ConflictException("This sale is already cancelled.")

class SaleNotFound : NotFoundException("This sale does not exist.")

// The order of a cancelled sale is paid again under a new sale id: the cancelled one is never used again.
class SaleCancelled : ConflictException("This sale is cancelled: its order is paid again as a new sale.")
