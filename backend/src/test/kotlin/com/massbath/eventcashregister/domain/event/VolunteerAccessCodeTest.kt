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

    @Test
    fun `should be typed as the very same digits`() {
        val code = VolunteerAccessCode.hydrate("0482")

        assertThat(code.isTypedAs("0482")).isTrue()
    }

    @Test
    fun `should not be typed as the same digits without its leading zero`() {
        val code = VolunteerAccessCode.hydrate("0482")

        assertThat(code.isTypedAs("482")).isFalse()
    }

    @Test
    fun `should not be typed as a longer code that starts with it`() {
        val code = VolunteerAccessCode.hydrate("4821")

        assertThat(code.isTypedAs("48210")).isFalse()
    }

    @Test
    fun `should not be typed as an empty code`() {
        val code = VolunteerAccessCode.hydrate("4821")

        assertThat(code.isTypedAs("")).isFalse()
    }

    @Test
    fun `should not be typed as the code surrounded by spaces`() {
        val code = VolunteerAccessCode.hydrate("4821")

        assertThat(code.isTypedAs(" 4821 ")).isFalse()
    }
}
