package com.massbath.eventcashregister.infrastructure.security

import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource

class OrganizerPropertiesTest {
    @ParameterizedTest
    @ValueSource(strings = ["", "   "])
    fun `should refuse to start with a blank organizer password`(password: String) {
        assertThatThrownBy { OrganizerProperties(password) }.isInstanceOf(IllegalArgumentException::class.java)
    }
}
