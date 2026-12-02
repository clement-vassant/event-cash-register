package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.infrastructure.persistence.ORGANIZER_PASSWORD
import jakarta.servlet.http.Cookie
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.mock.web.MockHttpSession
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post

class OrganizerSessionApiTest : ApiTest() {
    private fun logIn(password: String) =
        mockMvc.post("/api/organizer/session") {
            with(xsrfToken())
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
        logIn("winter-festival-2027").andExpect {
            status { isUnauthorized() }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.title") { value("Wrong organizer password") }
        }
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
                with(xsrfToken())
                this.session = session
            }.andExpect { status { isNoContent() } }

        // Then
        mockMvc.get("/api/organizer/session") { this.session = session }.andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `should give a visitor the XSRF cookie when checking the session`() {
        val response = mockMvc.get("/api/organizer/session").andReturn().response

        assertThat(response.getCookie("XSRF-TOKEN")?.value).isNotBlank()
    }

    @Test
    fun `should refuse a login without the XSRF token`() {
        mockMvc
            .post("/api/organizer/session") {
                contentType = MediaType.APPLICATION_JSON
                content = """{"password": "$ORGANIZER_PASSWORD"}"""
            }.andExpect { status { isForbidden() } }
    }

    @Test
    fun `should log in with the XSRF token of the cookie and renew it`() {
        // Given
        val visitorToken =
            mockMvc
                .get("/api/organizer/session")
                .andReturn()
                .response
                .getCookie("XSRF-TOKEN")!!
                .value

        // When
        val response =
            mockMvc
                .post("/api/organizer/session") {
                    cookie(Cookie("XSRF-TOKEN", visitorToken))
                    header("X-XSRF-TOKEN", visitorToken)
                    contentType = MediaType.APPLICATION_JSON
                    content = """{"password": "$ORGANIZER_PASSWORD"}"""
                }.andExpect { status { isNoContent() } }
                .andReturn()
                .response

        // Then the browser keeps the last XSRF-TOKEN cookie set
        val renewedToken = response.cookies.last { it.name == "XSRF-TOKEN" }.value
        assertThat(renewedToken).isNotBlank().isNotEqualTo(visitorToken)
    }

    @Test
    fun `should give the organizer a new session id on login`() {
        // Given
        val visitorSession = MockHttpSession()
        val visitorSessionId = visitorSession.id

        // When
        val result =
            mockMvc
                .post("/api/organizer/session") {
                    with(xsrfToken())
                    session = visitorSession
                    contentType = MediaType.APPLICATION_JSON
                    content = """{"password": "$ORGANIZER_PASSWORD"}"""
                }.andExpect { status { isNoContent() } }
                .andReturn()

        // Then
        assertThat(result.request.getSession(false)!!.id).isNotEqualTo(visitorSessionId)
    }
}
