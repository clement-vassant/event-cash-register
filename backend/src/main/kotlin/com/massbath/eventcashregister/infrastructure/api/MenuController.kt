package com.massbath.eventcashregister.infrastructure.api

import arrow.core.Either
import arrow.core.NonEmptyList
import arrow.core.nonEmptyListOf
import com.massbath.eventcashregister.application.preparation.AddAMenuItem
import com.massbath.eventcashregister.application.preparation.AddAMenuItemRequest
import com.massbath.eventcashregister.application.preparation.RemoveAMenuItem
import com.massbath.eventcashregister.application.preparation.ReviseAMenuItem
import com.massbath.eventcashregister.application.preparation.ReviseAMenuItemRequest
import com.massbath.eventcashregister.domain.error.EmptyMenuItemName
import com.massbath.eventcashregister.domain.error.EventChangeError
import com.massbath.eventcashregister.domain.error.InvalidPrice
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.error.MenuItemNameAlreadyTaken
import com.massbath.eventcashregister.domain.error.MenuItemNameTooLong
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.infrastructure.api.hateoas.linkTo
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.net.URI
import java.util.UUID

data class MenuItemBody(
    val name: String,
    val category: Category,
    val priceCents: Long,
)

data class AddedMenuItemResponse(
    val id: UUID,
)

@RestController
@RequestMapping("/api/events/{eventId}/menu/items")
class MenuController(
    private val addAMenuItem: AddAMenuItem,
    private val reviseAMenuItem: ReviseAMenuItem,
    private val removeAMenuItem: RemoveAMenuItem,
) {
    @PostMapping
    fun add(
        @PathVariable eventId: UUID,
        @RequestBody body: MenuItemBody,
    ): ResponseEntity<Any> =
        addAMenuItem(AddAMenuItemRequest(eventId, body.name, body.category, body.priceCents)).fold(
            ifLeft = { errors -> refusal(errors, eventId) },
            ifRight = { id ->
                ResponseEntity
                    .created(URI.create(linkTo(MenuController::revise, eventId, id.value).href))
                    .body(AddedMenuItemResponse(id.value))
            },
        )

    @PutMapping("/{itemId}")
    fun revise(
        @PathVariable eventId: UUID,
        @PathVariable itemId: UUID,
        @RequestBody body: MenuItemBody,
    ): ResponseEntity<Any> =
        reviseAMenuItem(
            ReviseAMenuItemRequest(eventId, itemId, body.name, body.category, body.priceCents),
        ).noContentOrRefusal(eventId, itemId)

    @DeleteMapping("/{itemId}")
    fun remove(
        @PathVariable eventId: UUID,
        @PathVariable itemId: UUID,
    ): ResponseEntity<Any> = removeAMenuItem(eventId, itemId).mapLeft(::nonEmptyListOf).noContentOrRefusal(eventId, itemId)

    private fun Either<NonEmptyList<MenuError>, Unit>.noContentOrRefusal(
        eventId: UUID,
        itemId: UUID,
    ): ResponseEntity<Any> = fold(ifLeft = { errors -> refusal(errors, eventId, itemId) }, ifRight = { ResponseEntity.noContent().build() })

    // Input errors are the only ones that come several at once, and they share the same problem.
    private fun refusal(
        errors: NonEmptyList<MenuError>,
        eventId: UUID,
        itemId: UUID? = null,
    ): ResponseEntity<Any> = ResponseEntity.of(errors.head.problem(eventId, itemId).withErrors(errors.map { it.code() })).build()

    private fun MenuError.problem(
        eventId: UUID,
        itemId: UUID?,
    ): ProblemDetail =
        when (this) {
            EmptyMenuItemName, MenuItemNameTooLong, InvalidPrice ->
                problem(HttpStatus.BAD_REQUEST, "Menu item refused", "The menu item cannot be saved until every listed error is fixed.")
            MenuItemNameAlreadyTaken ->
                problem(HttpStatus.CONFLICT, "Menu item name already taken", "Another item of the menu already has this name.")
            MenuItemNotFound -> problem(HttpStatus.NOT_FOUND, "Menu item not found", "The menu has no item with the id $itemId.")
            is EventChangeError -> toProblem(eventId)
        }

    private fun MenuError.code(): String =
        when (this) {
            EmptyMenuItemName -> "EMPTY_MENU_ITEM_NAME"
            MenuItemNameTooLong -> "MENU_ITEM_NAME_TOO_LONG"
            InvalidPrice -> "INVALID_PRICE"
            MenuItemNotFound -> "MENU_ITEM_NOT_FOUND"
            MenuItemNameAlreadyTaken -> "MENU_ITEM_NAME_ALREADY_TAKEN"
            is EventChangeError -> toCode()
        }
}
