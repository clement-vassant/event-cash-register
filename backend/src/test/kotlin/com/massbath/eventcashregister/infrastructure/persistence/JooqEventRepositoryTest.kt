package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.EventRepository
import org.springframework.beans.factory.annotation.Autowired

class JooqEventRepositoryTest :
    PostgresTest(),
    EventRepositoryContract {
    @Autowired
    private lateinit var jooqEventRepository: JooqEventRepository

    override val events: EventRepository get() = jooqEventRepository
}
