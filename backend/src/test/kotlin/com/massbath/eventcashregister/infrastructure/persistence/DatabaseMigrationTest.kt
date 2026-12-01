package com.massbath.eventcashregister.infrastructure.persistence

import org.assertj.core.api.Assertions.assertThat
import org.flywaydb.core.Flyway
import org.jooq.DSLContext
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired

class DatabaseMigrationTest : PostgresTest() {
    @Autowired
    private lateinit var flyway: Flyway

    @Autowired
    private lateinit var dsl: DSLContext

    @Test
    fun `should start the application on an up-to-date database`() {
        assertThat(flyway.info().pending()).isEmpty()
        assertThat(dsl.selectOne().fetchOne(0, Int::class.java)).isEqualTo(1)
    }
}
