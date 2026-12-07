package com.massbath.eventcashregister.domain.error

import com.massbath.eventcashregister.domain.event.EventId

class EventNotFound(
    id: EventId,
) : NotFoundException("No event has the id ${id.value}.")

// Another organizer saved a change of the same event between the read and the save of this one.
class EventChangedMeanwhile : ConflictException("Another change of the event was saved after it was read: read it again, then retry.")

class EventNotInPreparation : ConflictException("The event is no longer in preparation.")

class EmptyEventName : RejectedException("The name of the event cannot be empty.")

class EventNameTooLong(
    maxLength: Int,
) : RejectedException("The name of the event cannot be longer than $maxLength characters.")

class NegativeCashFloat : RejectedException("The cash float cannot be negative.")

class InvalidVolunteerAccessCode : RejectedException("The volunteer access code must have 4 to 6 digits.")

class NegativeCupDeposit : RejectedException("The cup deposit cannot be negative.")

class EventNotOpen : ConflictException("The stand of the event is not open.")

// A malformed code is a wrong code too: telling them apart would tell what the code looks like.
class WrongVolunteerAccessCode : RejectedException("The volunteer access code does not match.")

class TooManyWrongAccessCodes : TooManyAttemptsException("Too many wrong access codes were typed: try again in a minute.")
