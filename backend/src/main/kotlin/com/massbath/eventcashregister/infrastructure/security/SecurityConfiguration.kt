package com.massbath.eventcashregister.infrastructure.security

import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpMethod
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.http.SessionCreationPolicy
import org.springframework.security.oauth2.jose.jws.MacAlgorithm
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
                    .anyRequest()
                    .hasAuthority("SCOPE_${OrganizerSessionTokens.ORGANIZER_SCOPE}")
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
    ): OrganizerSessionTokens {
        val encoder: JwtEncoder = NimbusJwtEncoder.withSecretKey(signingKey(organizer)).algorithm(MacAlgorithm.HS256).build()
        return OrganizerSessionTokens(encoder, clock)
    }

    @Bean
    fun organizerSessionDecoder(
        organizer: OrganizerProperties,
        clock: Clock,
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
            .apply { setJwtValidator(JwtValidators.createDefaultWithValidators(notExpired, AssociationSubject())) }
    }

    private fun signingKey(organizer: OrganizerProperties): SecretKey = SecretKeySpec(organizer.tokenSecret.toByteArray(), "HmacSHA256")

    companion object {
        const val ORGANIZER_SESSION = "/api/organizer/session"
    }
}
