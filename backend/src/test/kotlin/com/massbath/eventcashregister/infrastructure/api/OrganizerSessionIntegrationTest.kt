package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.infrastructure.persistence.ORGANIZER_PASSWORD
import com.massbath.eventcashregister.infrastructure.persistence.ORGANIZER_TOKEN_SECRET
import org.junit.jupiter.api.Test
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.security.oauth2.jose.jws.MacAlgorithm
import org.springframework.security.oauth2.jwt.JwsHeader
import org.springframework.security.oauth2.jwt.JwtClaimsSet
import org.springframework.security.oauth2.jwt.JwtEncoderParameters
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import java.time.Duration
import java.time.Instant
import java.util.Base64
import javax.crypto.spec.SecretKeySpec

class OrganizerSessionIntegrationTest : IntegrationTest() {
    private val unknownEvent = "/api/events/00000000-0000-0000-0000-000000000000"

    private fun logIn(password: String) =
        mockMvc.post("/api/organizer/session") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"password": "$password"}"""
        }

    // An organizer route answers 404 for an unknown event once the token is accepted, 401 otherwise.
    private fun openAnOrganizerRouteWith(token: String): ResultActionsDsl = mockMvc.get(unknownEvent) { with(bearer(token)) }

    private fun ResultActionsDsl.isRefusedForWantOfASession() =
        andExpect {
            status { isUnauthorized() }
            header { string(HttpHeaders.WWW_AUTHENTICATE, "Bearer") }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.title") { value("Organizer session required") }
        }

    private fun tokenSignedWith(
        secret: String,
        scope: String = "ORGANIZER",
        lifetime: Duration? = Duration.ofHours(12),
    ): String {
        val encoder = NimbusJwtEncoder.withSecretKey(SecretKeySpec(secret.toByteArray(), "HmacSHA256")).build()
        val now = clock.instant()
        val claims =
            JwtClaimsSet
                .builder()
                .subject("organizer")
                .issuedAt(now)
                .claim("scope", scope)
                .apply { lifetime?.let { expiresAt(now.plus(it)) } }
                .build()
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).tokenValue
    }

    @Test
    fun `should give the organizer a session token expiring in 12 hours for the right password`() {
        logIn(ORGANIZER_PASSWORD).andExpect {
            status { isOk() }
            content { contentType(MediaType.APPLICATION_JSON) }
            jsonPath("$.token") { isNotEmpty() }
            jsonPath("$.expiresAt") { value("2027-06-14T20:00:00Z") }
            jsonPath("$.length()") { value(2) }
        }
    }

    @Test
    fun `should give the expiry to the second, as the token itself carries it`() {
        clock.advanceBy(Duration.ofMillis(750))

        logIn(ORGANIZER_PASSWORD).andExpect { jsonPath("$.expiresAt") { value("2027-06-14T20:00:00Z") } }
    }

    @Test
    fun `should accept the session token on an organizer route`() {
        val token = logInAsOrganizer()

        openAnOrganizerRouteWith(token).andExpect { status { isNotFound() } }
    }

    @Test
    fun `should refuse a wrong password`() {
        logIn("winter-festival-2027").andExpect {
            status { isUnauthorized() }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.title") { value("Wrong organizer password") }
            jsonPath("$.token") { doesNotExist() }
        }
    }

    @Test
    fun `should refuse an empty password`() {
        logIn("").andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `should refuse an organizer route without a session token`() {
        mockMvc.get(unknownEvent).isRefusedForWantOfASession()
    }

    @Test
    fun `should still accept the session token just before it expires`() {
        // Given
        val token = logInAsOrganizer()

        // When
        clock.advanceBy(Duration.ofHours(12).minusSeconds(1))

        // Then
        openAnOrganizerRouteWith(token).andExpect { status { isNotFound() } }
    }

    @Test
    fun `should refuse an expired session token`() {
        // Given
        val token = logInAsOrganizer()

        // When
        clock.advanceBy(Duration.ofHours(12).plusSeconds(1))

        // Then
        openAnOrganizerRouteWith(token).isRefusedForWantOfASession()
    }

    @Test
    fun `should refuse a tampered session token`() {
        // Given
        val (header, payload, signature) = logInAsOrganizer().split(".")
        val longerLived =
            String(Base64.getUrlDecoder().decode(payload))
                .replace(Regex("\"exp\":\\d+"), "\"exp\":${Instant.parse("2030-01-01T00:00:00Z").epochSecond}")
        val tampered = "$header.${Base64.getUrlEncoder().withoutPadding().encodeToString(longerLived.toByteArray())}.$signature"

        // When / Then
        openAnOrganizerRouteWith(tampered).isRefusedForWantOfASession()
    }

    @Test
    fun `should refuse a token signed with another secret`() {
        val forged = tokenSignedWith("another-secret-at-least-32-bytes-long!!")

        openAnOrganizerRouteWith(forged).isRefusedForWantOfASession()
    }

    @Test
    fun `should refuse a token without the organizer scope`() {
        val volunteerToken = tokenSignedWith(ORGANIZER_TOKEN_SECRET, scope = "VOLUNTEER")

        openAnOrganizerRouteWith(volunteerToken).andExpect {
            status { isForbidden() }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.title") { value("Organizer access required") }
            jsonPath("$.instance") { value(unknownEvent) }
        }
    }

    @Test
    fun `should refuse a session token without expiry`() {
        val everlasting = tokenSignedWith(ORGANIZER_TOKEN_SECRET, lifetime = null)

        openAnOrganizerRouteWith(everlasting).isRefusedForWantOfASession()
    }

    @Test
    fun `should refuse a malformed session token`() {
        openAnOrganizerRouteWith("not-a-token").isRefusedForWantOfASession()
    }
}
