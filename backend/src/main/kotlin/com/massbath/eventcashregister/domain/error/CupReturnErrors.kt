package com.massbath.eventcashregister.domain.error

class NoCupsToReturn : RejectedException("A cup return counts at least 1 cup.")

// The phone draws a new id for each count of returned cups: the same id with other returned cups is never a replay (two tabs of the same phone, for instance).
class CupReturnAlreadyRecorded : ConflictException("Other returned cups were already refunded under this cup return id.")
