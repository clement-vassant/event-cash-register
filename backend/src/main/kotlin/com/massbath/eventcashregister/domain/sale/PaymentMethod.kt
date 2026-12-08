package com.massbath.eventcashregister.domain.sale

import org.jmolecules.ddd.annotation.ValueObject

/** How the customer paid: it tells the cash box from the card payments, no rule depends on it. */
@ValueObject
enum class PaymentMethod { CASH, CARD }
