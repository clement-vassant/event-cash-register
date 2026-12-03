package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.infrastructure.persistence.AnotherOrganizerEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.ORGANIZER_PASSWORD
import com.massbath.eventcashregister.infrastructure.persistence.PostgresTest
import com.massbath.eventcashregister.testing.TestClock
import org.junit.jupiter.api.BeforeEach
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpMethod
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.request
import org.springframework.test.web.servlet.request.RequestPostProcessor
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper

data class Link(
    val href: String,
    val method: String,
)

/**
 * Integration tests run the whole Spring application against the real PostgreSQL of [PostgresTest],
 * and follow the links of the responses as the front does, rather than building the URLs.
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

    protected fun ResultActionsDsl.body(): JsonNode = JsonMapper().readTree(andReturn().response.contentAsString)

    protected fun JsonNode.link(relation: String): Link {
        val link = get("_links")?.get(relation) ?: throw AssertionError("Expected a link $relation in $this")
        return Link(link.get("href").asString(), link.get("method").asString())
    }

    protected fun JsonNode.menuItem(id: String): JsonNode =
        get("menu").firstOrNull { it.get("id").asString() == id } ?: throw AssertionError("Expected the menu item $id in $this")

    protected fun follow(
        link: Link,
        token: String? = null,
        body: String? = null,
    ): ResultActionsDsl =
        mockMvc.request(HttpMethod.valueOf(link.method), link.href) {
            token?.let { with(bearer(it)) }
            body?.let {
                contentType = MediaType.APPLICATION_JSON
                content = it
            }
        }
}
