package com.massbath.eventcashregister.infrastructure.api.hateoas

import org.springframework.core.annotation.AnnotatedElementUtils
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.util.UriComponentsBuilder
import kotlin.reflect.KFunction
import kotlin.reflect.jvm.javaMethod

data class Link(
    val href: String,
    val method: String,
)

typealias Links = Map<String, Link>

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
    return Link(href, httpMethod.name)
}

/** The `self` link, if any, then one link per available action, under the action's name in camelCase. */
fun <A : Enum<A>> links(
    self: Link?,
    actions: Set<A>,
    linkOf: (A) -> Link,
): Links =
    buildMap {
        self?.let { put("self", it) }
        actions.sortedBy { it.ordinal }.forEach { put(it.relation(), linkOf(it)) }
    }

// ADD_A_MENU_ITEM becomes addAMenuItem, the name of the use case it stands for.
internal fun Enum<*>.relation(): String =
    name
        .lowercase()
        .split('_')
        .mapIndexed { index, word -> if (index == 0) word else word.replaceFirstChar(Char::uppercaseChar) }
        .joinToString("")
