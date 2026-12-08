package com.massbath.eventcashregister.infrastructure.api

import io.swagger.v3.oas.models.OpenAPI
import io.swagger.v3.oas.models.info.Info
import io.swagger.v3.oas.models.media.ArraySchema
import io.swagger.v3.oas.models.media.Content
import io.swagger.v3.oas.models.media.IntegerSchema
import io.swagger.v3.oas.models.media.MediaType
import io.swagger.v3.oas.models.media.ObjectSchema
import io.swagger.v3.oas.models.media.Schema
import io.swagger.v3.oas.models.media.StringSchema
import io.swagger.v3.oas.models.responses.ApiResponse
import io.swagger.v3.oas.models.servers.Server
import org.springdoc.core.customizers.OpenApiCustomizer
import org.springdoc.core.customizers.OperationCustomizer
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

/**
 * The API description that `mise run api:generate` writes to docs/openapi.json, and from which the front generates its types.
 * Only the profile openapi serves it.
 */
@Configuration(proxyBeanMethods = false)
class OpenApiConfiguration {
    // A relative server: the file stays the same whatever port or host generated it.
    @Bean
    fun apiDescription(): OpenAPI =
        OpenAPI()
            .info(Info().title("Event cash register API").version("v1"))
            .servers(listOf(Server().url("/")))

    // Named after the controller and its method (EventController.show is eventShow): springdoc would otherwise number
    // the methods sharing a name (show, show_1) in the order it finds the controllers, which may vary between builds.
    @Bean
    fun nameOperationsAfterTheirController(): OperationCustomizer =
        OperationCustomizer { operation, handler ->
            val controller =
                handler.beanType.simpleName
                    .removeSuffix("Controller")
                    .replaceFirstChar(Char::lowercaseChar)
            operation.operationId(controller + handler.method.name.replaceFirstChar(Char::uppercaseChar))
        }

    @Bean
    fun describeTheAnswersAsSent(): OpenApiCustomizer =
        OpenApiCustomizer { api ->
            val schemas = api.components.schemas
            schemas.values.forEach { it.leaveOutMissingValues() }
            schemas[PROBLEM] = problemDetails()
            api.paths.values
                .flatMap { it.readOperations() }
                .forEach { it.responses.addApiResponse("4XX", refused()) }
        }

    // The API leaves a missing value out rather than writing null (a link the aggregate does not offer, no cash register yet):
    // an optional property is described as absent, so that the front types it `?: Link`, not `Link | null`.
    private fun Schema<*>.leaveOutMissingValues() {
        val required = required.orEmpty()
        properties.orEmpty().forEach { (name, property) ->
            if (name in required) return@forEach
            property.types?.remove("null")
            val notNull = property.oneOf?.singleOrNull { it.`$ref` != null }
            if (notNull != null) properties[name] = notNull
        }
    }

    // What DomainExceptionHandler and Spring Boot answer to a refused request (RFC 9457), with the codes the front reads.
    private fun problemDetails(): Schema<*> =
        ObjectSchema()
            .addProperty("type", StringSchema())
            .addProperty("title", StringSchema())
            .addProperty("status", IntegerSchema())
            .addProperty("detail", StringSchema())
            .addProperty("instance", StringSchema())
            .addProperty("errors", ArraySchema().items(StringSchema()))
            .required(listOf("status", "title"))

    private fun refused(): ApiResponse =
        ApiResponse()
            .description("Refused: problem details (RFC 9457), with the codes of the refusals in errors")
            .content(Content().addMediaType("application/problem+json", MediaType().schema(Schema<Any>().`$ref`(PROBLEM))))

    private companion object {
        const val PROBLEM = "ProblemDetail"
    }
}
