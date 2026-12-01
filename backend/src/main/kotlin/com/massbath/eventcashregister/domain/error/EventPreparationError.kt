package com.massbath.eventcashregister.domain.error

sealed interface EventPreparationError

data object EmptyEventName : EventPreparationError

data object EventNameTooLong : EventPreparationError

data object NegativeCashFloat : EventPreparationError

data object InvalidVolunteerAccessCode : EventPreparationError
