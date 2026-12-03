package com.massbath.eventcashregister.domain.error

// Refusals that any change of a saved event may meet, whatever the change: each kind of change reports them among its own.
sealed interface EventChangeError :
    MenuError,
    CupDepositError

// Another organizer saved a change of the same event between the read and the save of this one.
data object EventChangedMeanwhile : EventChangeError
