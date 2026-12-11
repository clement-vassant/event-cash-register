package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.annotation.ValueObject
import java.time.LocalDate

/** The stand setup of another event of the association, as offered to copy: what it holds, not its items themselves. */
@ValueObject
data class StandSetupToCopy(
    val event: EventSummary,
    val menuItemCount: Int,
    val cupDeposit: CupDeposit,
    val paymentTerminal: PaymentTerminal,
) {
    // The same rule as Menu.copied(), which refuses an empty menu with NothingToCopy.
    fun hasItems(): Boolean = menuItemCount > 0
}

@ValueObject
class StandSetupsToCopy private constructor(
    private val setups: List<StandSetupToCopy>,
) {
    /** The stand setups worth copying, in the order of « Mes événements ». */
    fun upcomingFirst(today: LocalDate): List<StandSetupToCopy> =
        setups.filter(StandSetupToCopy::hasItems).inTheOrderOfMyEvents(today, StandSetupToCopy::event)

    companion object {
        fun hydrate(setups: List<StandSetupToCopy>): StandSetupsToCopy = StandSetupsToCopy(setups)
    }
}
