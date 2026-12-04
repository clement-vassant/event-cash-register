package com.massbath.eventcashregister.infrastructure.security

import org.assertj.core.api.Assertions.assertThatCode
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import java.util.UUID

class OrganizerPropertiesTest {
    private val tokenSecret = "fake-organizer-token-secret-for-tests-only"
    private val organizationId = UUID.fromString("5b0f6c1e-8f3a-4d2b-9c71-2e4a6d8b1f03")

    @ParameterizedTest
    @ValueSource(strings = ["", "   "])
    fun `should refuse to start with a blank organizer password`(password: String) {
        assertThatThrownBy { OrganizerProperties(password, tokenSecret, organizationId) }.isInstanceOf(IllegalArgumentException::class.java)
    }

    @ParameterizedTest
    @ValueSource(strings = ["", "only-31-bytes-long-token-secret"])
    fun `should refuse to start with a token secret shorter than 32 bytes`(secret: String) {
        assertThatThrownBy { OrganizerProperties("summer-festival-2027", secret, organizationId) }
            .isInstanceOf(IllegalArgumentException::class.java)
            .hasMessageContaining("ORGANIZER_TOKEN_SECRET")
    }

    @Test
    fun `should start with a token secret of 32 bytes`() {
        assertThatCode { OrganizerProperties("summer-festival-2027", "x".repeat(32), organizationId) }.doesNotThrowAnyException()
    }
}
