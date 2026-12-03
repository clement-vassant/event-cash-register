package com.massbath.eventcashregister.domain.error

sealed interface EventLookupError

data object EventNotFound : EventLookupError, EventChangeError
