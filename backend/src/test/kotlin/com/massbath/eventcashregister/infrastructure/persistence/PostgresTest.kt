package com.massbath.eventcashregister.infrastructure.persistence

import org.springframework.boot.test.context.SpringBootTest
import org.springframework.test.context.DynamicPropertyRegistry
import org.springframework.test.context.DynamicPropertySource
import org.testcontainers.postgresql.PostgreSQLContainer

const val ORGANIZER_PASSWORD = "summer-festival-2027"
const val ORGANIZER_TOKEN_SECRET = "fake-organizer-token-secret-for-tests-only"

@SpringBootTest
abstract class PostgresTest {
    companion object {
        private val externalDatabaseUrl: String? = System.getenv("TEST_DATABASE_URL")

        private val container: PostgreSQLContainer? by lazy {
            PostgreSQLContainer("postgres:17-alpine").apply { start() }
        }

        @JvmStatic
        @DynamicPropertySource
        fun databaseProperties(registry: DynamicPropertyRegistry) {
            registry.add("organizer.password") { ORGANIZER_PASSWORD }
            registry.add("organizer.token-secret") { ORGANIZER_TOKEN_SECRET }
            if (externalDatabaseUrl != null) {
                registry.add("spring.datasource.url") { externalDatabaseUrl }
                registry.add("spring.datasource.username") { System.getenv("TEST_DATABASE_USERNAME") }
                registry.add("spring.datasource.password") { System.getenv("TEST_DATABASE_PASSWORD") }
            } else {
                val postgres = requireNotNull(container)
                registry.add("spring.datasource.url", postgres::getJdbcUrl)
                registry.add("spring.datasource.username", postgres::getUsername)
                registry.add("spring.datasource.password", postgres::getPassword)
            }
        }
    }
}
