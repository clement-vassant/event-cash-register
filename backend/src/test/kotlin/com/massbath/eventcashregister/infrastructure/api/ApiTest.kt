package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.infrastructure.persistence.ORGANIZER_PASSWORD
import com.massbath.eventcashregister.infrastructure.persistence.PostgresTest
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.http.MediaType
import org.springframework.mock.web.MockHttpSession
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.post

/**
 * API tests run the whole Spring application against the real PostgreSQL of [PostgresTest]:
 * the event page is read by a jOOQ query service, so an in-memory repository could not serve it.
 */
@AutoConfigureMockMvc
abstract class ApiTest : PostgresTest() {
    @Autowired
    protected lateinit var mockMvc: MockMvc

    protected fun logInAsOrganizer(): MockHttpSession {
        val result =
            mockMvc
                .post("/api/organizer/session") {
                    with(csrf())
                    contentType = MediaType.APPLICATION_JSON
                    content = """{"password": "$ORGANIZER_PASSWORD"}"""
                }.andExpect { status { isNoContent() } }
                .andReturn()
        return result.request.getSession(false) as MockHttpSession
    }
}
