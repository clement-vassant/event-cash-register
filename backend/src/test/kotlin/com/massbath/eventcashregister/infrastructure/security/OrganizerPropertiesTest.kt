package com.massbath.eventcashregister.infrastructure.security

import org.assertj.core.api.Assertions.assertThatCode
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource

class OrganizerPropertiesTest {
    private val tokenSecret = "fake-organizer-token-secret-for-tests-only"

    @ParameterizedTest
    @ValueSource(strings = ["", "   "])
    fun `should refuse to start with a blank organizer password`(password: String) {
        assertThatThrownBy { OrganizerProperties(password, tokenSecret) }.isInstanceOf(IllegalArgumentException::class.java)
    }

    @ParameterizedTest
    @ValueSource(strings = ["", "only-31-bytes-long-token-secret"])
    fun `should refuse to start with a token secret shorter than 32 bytes`(secret: String) {
        assertThatThrownBy { OrganizerProperties("summer-festival-2027", secret) }
            .isInstanceOf(IllegalArgumentException::class.java)
            .hasMessageContaining("ORGANIZER_TOKEN_SECRET")
    }

    @Test
    fun `should start with a token secret of 32 bytes`() {
        assertThatCode { OrganizerProperties("summer-festival-2027", "x".repeat(32)) }.doesNotThrowAnyException()
    }
}
