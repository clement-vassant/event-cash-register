package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.infrastructure.persistence.ORGANIZER_PASSWORD
import com.massbath.eventcashregister.infrastructure.persistence.PostgresTest
import jakarta.servlet.http.Cookie
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.http.MediaType
import org.springframework.mock.web.MockHttpSession
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.request.RequestPostProcessor

private const val TEST_XSRF_TOKEN = "4b8f2c1e-xsrf-token-for-api-tests"

/**
 * API tests run the whole Spring application against the real PostgreSQL of [PostgresTest]:
 * the event page is read by a jOOQ query service, so an in-memory repository could not serve it.
 */
@AutoConfigureMockMvc
abstract class ApiTest : PostgresTest() {
    @Autowired
    protected lateinit var mockMvc: MockMvc

    // The real double-submit check of csrf { spa() }: the same token in the XSRF-TOKEN cookie and the X-XSRF-TOKEN header.
    // (spring-security-test's csrf() would swap the token repository of the shared context for a session-based one.)
    protected fun xsrfToken() =
        RequestPostProcessor { request ->
            request.setCookies(*request.cookies.orEmpty(), Cookie("XSRF-TOKEN", TEST_XSRF_TOKEN))
            request.addHeader("X-XSRF-TOKEN", TEST_XSRF_TOKEN)
            request
        }

    protected fun logInAsOrganizer(): MockHttpSession {
        val result =
            mockMvc
                .post("/api/organizer/session") {
                    with(xsrfToken())
                    contentType = MediaType.APPLICATION_JSON
                    content = """{"password": "$ORGANIZER_PASSWORD"}"""
                }.andExpect { status { isNoContent() } }
                .andReturn()
        return result.request.getSession(false) as MockHttpSession
    }
}
