package com.massbath.eventcashregister.infrastructure.api.hateoas

import org.springframework.core.annotation.AnnotatedElementUtils
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.util.UriComponentsBuilder
import kotlin.reflect.KFunction
import kotlin.reflect.jvm.javaMethod

data class Link(
    val href: String,
    val method: LinkMethod,
)

// The methods a link may carry: an enum, so that the API description lists them and the front types them.
enum class LinkMethod { GET, POST, PUT, PATCH, DELETE }

/**
 * Links to the route of a controller method: its path and HTTP method are read from the controller's mappings,
 * with [pathVariables] in the order of the route's placeholders. The href is a path without scheme nor host.
 */
fun linkTo(
    route: KFunction<*>,
    vararg pathVariables: Any,
): Link {
    val method = requireNotNull(route.javaMethod) { "$route is not a controller method" }
    val controllerMapping = AnnotatedElementUtils.findMergedAnnotation(method.declaringClass, RequestMapping::class.java)
    val routeMapping =
        requireNotNull(AnnotatedElementUtils.findMergedAnnotation(method, RequestMapping::class.java)) { "$route is not mapped" }
    val href =
        UriComponentsBuilder
            .fromPath(controllerMapping?.path?.firstOrNull().orEmpty())
            .path(routeMapping.path.firstOrNull().orEmpty())
            .buildAndExpand(*pathVariables)
            .encode()
            .toUriString()
    val httpMethod = requireNotNull(routeMapping.method.singleOrNull()) { "$route is not mapped to a single HTTP method" }
    return Link(href, LinkMethod.valueOf(httpMethod.name))
}

/**
 * The link of [action] when the aggregate offers it, nothing otherwise: each response lists its relations in a class of
 * its own, so that the API description, and the types of the front, name every relation it may carry.
 */
fun <A : Enum<A>> Set<A>.ifPresent(
    action: A,
    linkOf: () -> Link,
): Link? = if (action in this) linkOf() else null
