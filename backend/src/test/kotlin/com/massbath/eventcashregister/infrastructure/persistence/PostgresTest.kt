package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.testing.TestClock
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.test.context.TestConfiguration
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.context.annotation.Primary

const val ORGANIZER_PASSWORD = "summer-festival-2027"
const val ORGANIZER_TOKEN_SECRET = "fake-organizer-token-secret-for-tests-only"

/**
 * Starts the whole application on a PostgreSQL container, declared in [TestcontainersConfiguration].
 * Every test against the database shares this exact configuration, so Spring caches a single
 * application context, and so starts a single container, for the whole test run.
 */
@SpringBootTest(
    properties = [
        "organizer.password=$ORGANIZER_PASSWORD",
        "organizer.token-secret=$ORGANIZER_TOKEN_SECRET",
    ],
)
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration::class, PostgresTest.FixedClock::class, PostgresTest.AnotherOrganizer::class)
abstract class PostgresTest {
    @TestConfiguration(proxyBeanMethods = false)
    class FixedClock {
        @Bean
        @Primary
        fun testClock() = TestClock()
    }

    @TestConfiguration(proxyBeanMethods = false)
    class AnotherOrganizer {
        @Bean
        @Primary
        fun anotherOrganizer(events: JooqEventRepository) = AnotherOrganizerEventRepository(events)
    }
}
