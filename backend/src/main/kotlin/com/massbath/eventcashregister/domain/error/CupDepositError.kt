package com.massbath.eventcashregister.domain.error

sealed interface CupDepositError

data object NegativeCupDeposit : CupDepositError
