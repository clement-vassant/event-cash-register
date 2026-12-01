package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.infrastructure.persistence.ORGANIZER_PASSWORD
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.mock.web.MockHttpSession
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post

class OrganizerSessionApiTest : ApiTest() {
    private fun logIn(password: String) =
        mockMvc.post("/api/organizer/session") {
            with(csrf())
            contentType = MediaType.APPLICATION_JSON
            content = """{"password": "$password"}"""
        }

    @Test
    fun `should log in the organizer with the right password`() {
        // When
        val result = logIn(ORGANIZER_PASSWORD).andExpect { status { isNoContent() } }.andReturn()

        // Then
        val session = result.request.getSession(false) as MockHttpSession
        mockMvc.get("/api/organizer/session") { this.session = session }.andExpect { status { isNoContent() } }
    }

    @Test
    fun `should refuse a wrong password`() {
        logIn("winter-festival-2027").andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `should refuse an empty password`() {
        logIn("").andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `should not log in the organizer after a wrong password`() {
        val result = logIn("winter-festival-2027").andReturn()

        val session = (result.request.getSession(false) as MockHttpSession?) ?: MockHttpSession()
        mockMvc.get("/api/organizer/session") { this.session = session }.andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `should tell a visitor that no organizer is logged in`() {
        mockMvc.get("/api/organizer/session").andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `should log out the organizer`() {
        // Given
        val session = logInAsOrganizer()

        // When
        mockMvc
            .delete("/api/organizer/session") {
                with(csrf())
                this.session = session
            }.andExpect { status { isNoContent() } }

        // Then
        mockMvc.get("/api/organizer/session") { this.session = session }.andExpect { status { isUnauthorized() } }
    }
}
