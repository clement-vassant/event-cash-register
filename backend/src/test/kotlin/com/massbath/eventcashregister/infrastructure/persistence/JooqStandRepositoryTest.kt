package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.stand.StandRepository
import org.springframework.beans.factory.annotation.Autowired

class JooqStandRepositoryTest :
    PostgresTest(),
    StandRepositoryContract {
    @Autowired
    private lateinit var jooqEventRepository: JooqEventRepository

    @Autowired
    private lateinit var jooqStandRepository: JooqStandRepository

    override val events: EventRepository get() = jooqEventRepository
    override val stands: StandRepository get() = jooqStandRepository
}
