package com.massbath.eventcashregister.infrastructure.security

import org.springframework.boot.context.properties.ConfigurationProperties
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.HttpMethod
import org.springframework.http.HttpStatus
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.web.SecurityFilterChain
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler
import org.springframework.security.web.csrf.CsrfFilter
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher
import tools.jackson.databind.json.JsonMapper

@ConfigurationProperties("organizer")
data class OrganizerProperties(
    val password: String,
) {
    init {
        require(password.isNotBlank()) { "ORGANIZER_PASSWORD must not be blank: nobody could log in as the organizer" }
    }
}

@Configuration
@EnableConfigurationProperties(OrganizerProperties::class)
class SecurityConfiguration {
    @Bean
    fun securityFilterChain(
        http: HttpSecurity,
        jsonMapper: JsonMapper,
    ): SecurityFilterChain =
        http
            .authorizeHttpRequests {
                it
                    .requestMatchers(HttpMethod.POST, ORGANIZER_SESSION)
                    .permitAll()
                    .requestMatchers("/actuator/health", "/error")
                    .permitAll()
                    .anyRequest()
                    .authenticated()
            }
            // An API answers 401 rather than redirecting to a login page: the front shows its own.
            .exceptionHandling { it.authenticationEntryPoint(OrganizerSessionRequired(jsonMapper)) }
            // The React front reads the XSRF-TOKEN cookie and sends it back in the X-XSRF-TOKEN header.
            .csrf { it.spa() }
            .addFilterAfter(CsrfCookieFilter(), CsrfFilter::class.java)
            .logout {
                it
                    .logoutRequestMatcher(PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.DELETE, ORGANIZER_SESSION))
                    .logoutSuccessHandler(HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT))
            }.build()

    companion object {
        const val ORGANIZER_SESSION = "/api/organizer/session"
    }
}
