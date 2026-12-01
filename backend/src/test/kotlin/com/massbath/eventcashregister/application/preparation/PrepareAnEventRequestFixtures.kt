package com.massbath.eventcashregister.application.preparation

import java.time.LocalDate

object PrepareAnEventRequestFixtures {
    fun villageFair(): PrepareAnEventRequest =
        PrepareAnEventRequest(
            name = "Village fair",
            date = LocalDate.of(2027, 6, 14),
            cashFloatCents = 15_000,
            volunteerAccessCode = "4821",
        )
}
