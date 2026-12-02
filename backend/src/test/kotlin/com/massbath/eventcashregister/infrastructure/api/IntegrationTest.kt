package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.infrastructure.persistence.AnotherOrganizerEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.ORGANIZER_PASSWORD
import com.massbath.eventcashregister.infrastructure.persistence.PostgresTest
import com.massbath.eventcashregister.testing.TestClock
import org.junit.jupiter.api.BeforeEach
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.request.RequestPostProcessor
import tools.jackson.databind.json.JsonMapper

/**
 * Integration tests run the whole Spring application against the real PostgreSQL of [PostgresTest]:
 * the event page is read by a jOOQ query service, so an in-memory repository could not serve it.
 */
abstract class IntegrationTest : PostgresTest() {
    @Autowired
    protected lateinit var mockMvc: MockMvc

    @Autowired
    protected lateinit var clock: TestClock

    @Autowired
    protected lateinit var anotherOrganizer: AnotherOrganizerEventRepository

    // The application context, and so the clock and the other organizer, is shared by every integration test.
    @BeforeEach
    fun resetClock() = clock.reset()

    @BeforeEach
    fun idleAnotherOrganizer() = anotherOrganizer.stayIdle()

    protected fun bearer(token: String) =
        RequestPostProcessor { request ->
            request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer $token")
            request
        }

    /** Returns the organizer's session token. */
    protected fun logInAsOrganizer(): String {
        val response =
            mockMvc
                .post("/api/organizer/session") {
                    contentType = MediaType.APPLICATION_JSON
                    content = """{"password": "$ORGANIZER_PASSWORD"}"""
                }.andExpect { status { isOk() } }
                .andReturn()
                .response
                .contentAsString
        return JsonMapper().readTree(response).get("token").asString()
    }
}
