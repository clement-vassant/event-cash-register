package com.massbath.eventcashregister.domain.event

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test

class VolunteerAccessCodeTest {
    @Test
    fun `should not reveal the volunteer access code in its text form`() {
        val code = VolunteerAccessCode.hydrate("4821")

        val text = "Prepared with $code"

        assertThat(text).doesNotContain("4821")
    }
}
