package com.massbath.eventcashregister.domain.error

class NoCupsToReturn : RejectedException("A cup return counts at least 1 cup.")

// The phone draws a new id for each cup return: the same id with other returned cups is a bug of a phone, never a replay.
class CupReturnAlreadyRecorded : ConflictException("Other returned cups were already refunded under this cup return id.")
