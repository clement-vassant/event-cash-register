package com.massbath.eventcashregister.infrastructure.security

import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.core.annotation.Order
import org.springframework.http.HttpMethod
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.http.SessionCreationPolicy
import org.springframework.security.oauth2.core.OAuth2TokenValidator
import org.springframework.security.oauth2.jose.jws.MacAlgorithm
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.security.oauth2.jwt.JwtDecoder
import org.springframework.security.oauth2.jwt.JwtEncoder
import org.springframework.security.oauth2.jwt.JwtTimestampValidator
import org.springframework.security.oauth2.jwt.JwtValidators
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter
import org.springframework.security.web.SecurityFilterChain
import tools.jackson.databind.json.JsonMapper
import java.time.Clock
import java.time.Duration
import javax.crypto.SecretKey
import javax.crypto.spec.SecretKeySpec

@Configuration
@EnableConfigurationProperties(OrganizerProperties::class)
class SecurityConfiguration {
    // Its own chain, before the organizer's which takes any request: the cash register answers 401 to any session it refuses.
    @Bean
    @Order(1)
    fun cashRegisterFilterChain(
        http: HttpSecurity,
        jsonMapper: JsonMapper,
        organizer: OrganizerProperties,
        clock: Clock,
        wrongAccessCodeLimit: WrongAccessCodeLimit,
    ): SecurityFilterChain {
        val sessionRequired = VolunteerSessionRequired(jsonMapper)
        return http
            .securityMatcher("$CASH_REGISTERS/**")
            .authorizeHttpRequests {
                it
                    .requestMatchers(HttpMethod.POST, "$CASH_REGISTERS/{$EVENT_ID}/session")
                    .permitAll()
                    .requestMatchers(HttpMethod.GET, "$CASH_REGISTERS/{$EVENT_ID}")
                    .access(volunteerOfTheCashRegister(EVENT_ID))
                    .requestMatchers(HttpMethod.POST, "$CASH_REGISTERS/{$EVENT_ID}/order-total")
                    .access(volunteerOfTheCashRegister(EVENT_ID))
                    .requestMatchers(HttpMethod.POST, "$CASH_REGISTERS/{$EVENT_ID}/sales/cash")
                    .access(volunteerOfTheCashRegister(EVENT_ID))
                    .requestMatchers(HttpMethod.POST, "$CASH_REGISTERS/{$EVENT_ID}/sales/card")
                    .access(volunteerOfTheCashRegister(EVENT_ID))
                    .requestMatchers(HttpMethod.PUT, "$CASH_REGISTERS/{$EVENT_ID}/sales/{saleId}/cancellation")
                    .access(volunteerOfTheCashRegister(EVENT_ID))
                    .requestMatchers(HttpMethod.POST, "$CASH_REGISTERS/{$EVENT_ID}/cup-returns")
                    .access(volunteerOfTheCashRegister(EVENT_ID))
                    .anyRequest()
                    .denyAll()
            }.sessionManagement { it.sessionCreationPolicy(SessionCreationPolicy.STATELESS) }
            .csrf { it.disable() }
            .oauth2ResourceServer {
                it
                    .jwt { jwt -> jwt.decoder(sessionDecoder(organizer, clock)) }
                    .authenticationEntryPoint(sessionRequired)
                    .accessDeniedHandler(sessionRequired)
            }.exceptionHandling { it.authenticationEntryPoint(sessionRequired).accessDeniedHandler(sessionRequired) }
            .addFilterAfter(EventInLogs(), BearerTokenAuthenticationFilter::class.java)
            // Built here rather than as a bean, which Spring Boot would also run on every request outside this chain.
            .addFilterAfter(WrongAccessCodeLimitFilter(wrongAccessCodeLimit, jsonMapper), EventInLogs::class.java)
            .build()
    }

    @Bean
    fun securityFilterChain(
        http: HttpSecurity,
        jsonMapper: JsonMapper,
        organizerSessionDecoder: JwtDecoder,
    ): SecurityFilterChain {
        // An API answers 401 rather than redirecting to a login page: the front shows its own.
        val sessionRequired = OrganizerSessionRequired(jsonMapper)
        val accessRequired = OrganizerAccessRequired(jsonMapper)
        return http
            .authorizeHttpRequests {
                it
                    .requestMatchers(HttpMethod.POST, ORGANIZER_SESSION)
                    .permitAll()
                    .requestMatchers("/actuator/health", "/error")
                    .permitAll()
                    // Served only by the profile openapi, which writes docs/openapi.json; elsewhere it does not exist.
                    .requestMatchers(HttpMethod.GET, "/v3/api-docs")
                    .permitAll()
                    .anyRequest()
                    .hasAuthority("SCOPE_${SessionTokens.ORGANIZER_SCOPE}")
            }.sessionManagement { it.sessionCreationPolicy(SessionCreationPolicy.STATELESS) }
            // The token travels in the Authorization header, never in a cookie, so a forged cross-site request cannot carry it.
            .csrf { it.disable() }
            .oauth2ResourceServer {
                it
                    .jwt { jwt -> jwt.decoder(organizerSessionDecoder) }
                    .authenticationEntryPoint(sessionRequired)
                    .accessDeniedHandler(accessRequired)
            }.exceptionHandling { it.authenticationEntryPoint(sessionRequired).accessDeniedHandler(accessRequired) }
            .addFilterAfter(AssociationInLogs(), BearerTokenAuthenticationFilter::class.java)
            .build()
    }

    @Bean
    fun organizerSessionTokens(
        organizer: OrganizerProperties,
        clock: Clock,
    ): OrganizerSessionTokens = OrganizerSessionTokens(sessionEncoder(organizer), clock)

    @Bean
    fun volunteerSessionTokens(
        organizer: OrganizerProperties,
        clock: Clock,
    ): VolunteerSessionTokens = VolunteerSessionTokens(sessionEncoder(organizer), clock)

    @Bean
    fun wrongAccessCodeLimit(clock: Clock): WrongAccessCodeLimit = WrongAccessCodeLimit(clock)

    @Bean
    fun organizerSessionDecoder(
        organizer: OrganizerProperties,
        clock: Clock,
    ): JwtDecoder = sessionDecoder(organizer, clock, AssociationSubject())

    private fun sessionEncoder(organizer: OrganizerProperties): JwtEncoder =
        NimbusJwtEncoder.withSecretKey(signingKey(organizer)).algorithm(MacAlgorithm.HS256).build()

    private fun sessionDecoder(
        organizer: OrganizerProperties,
        clock: Clock,
        vararg checks: OAuth2TokenValidator<Jwt>,
    ): JwtDecoder {
        // No clock skew: the token is issued and checked by this same server. A token without expiry would never end.
        val notExpired =
            JwtTimestampValidator(Duration.ZERO).apply {
                setClock(clock)
                setAllowEmptyExpiryClaim(false)
            }
        return NimbusJwtDecoder
            .withSecretKey(signingKey(organizer))
            .macAlgorithm(MacAlgorithm.HS256)
            .build()
            .apply { setJwtValidator(JwtValidators.createDefaultWithValidators(notExpired, *checks)) }
    }

    private fun signingKey(organizer: OrganizerProperties): SecretKey = SecretKeySpec(organizer.tokenSecret.toByteArray(), "HmacSHA256")

    companion object {
        const val ORGANIZER_SESSION = "/api/organizer/session"
        const val CASH_REGISTERS = "/api/cash-registers"
        private const val EVENT_ID = "eventId"
    }
}
