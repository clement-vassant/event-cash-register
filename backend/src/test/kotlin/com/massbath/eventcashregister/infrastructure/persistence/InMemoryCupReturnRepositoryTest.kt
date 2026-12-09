package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.cupreturn.CupReturn
import com.massbath.eventcashregister.domain.cupreturn.CupReturnRepository
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository

class InMemoryCupReturnRepositoryTest : CupReturnRepositoryContract {
    private val inMemoryCupReturns = InMemoryCupReturnRepository()

    override val events: EventRepository = InMemoryEventRepository()
    override val cupReturns: CupReturnRepository = inMemoryCupReturns

    override fun recordedCupReturnsOf(event: EventId): List<CupReturn> = inMemoryCupReturns.all().filter { it.eventId == event }
}
