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
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventNotFound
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
    val servedInCup: Boolean,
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
        addAMenuItem(AddAMenuItemRequest(eventId, body.name, body.category, body.priceCents, body.servedInCup)).fold(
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
            ReviseAMenuItemRequest(eventId, itemId, body.name, body.category, body.priceCents, body.servedInCup),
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
    ): ResponseEntity<Any> {
        val problem = errors.head.problem(eventId, itemId).apply { setProperty("errors", errors.map { it.code() }) }
        return ResponseEntity.of(problem).build()
    }

    private fun MenuError.problem(
        eventId: UUID,
        itemId: UUID?,
    ): ProblemDetail =
        when (this) {
            EmptyMenuItemName, MenuItemNameTooLong, InvalidPrice ->
                problem(HttpStatus.BAD_REQUEST, "Menu item refused", "The menu item cannot be saved until every listed error is fixed.")
            MenuItemNameAlreadyTaken ->
                problem(HttpStatus.CONFLICT, "Menu item name already taken", "Another item of the menu already has this name.")
            EventChangedMeanwhile ->
                problem(
                    HttpStatus.CONFLICT,
                    "Event changed meanwhile",
                    "Another change of the event was saved after it was read: read it again, then retry.",
                )
            EventNotFound -> problem(HttpStatus.NOT_FOUND, "Event not found", "No event has the id $eventId.")
            MenuItemNotFound -> problem(HttpStatus.NOT_FOUND, "Menu item not found", "The menu has no item with the id $itemId.")
        }

    private fun problem(
        status: HttpStatus,
        title: String,
        detail: String,
    ): ProblemDetail = ProblemDetail.forStatusAndDetail(status, detail).apply { this.title = title }

    private fun MenuError.code(): String =
        when (this) {
            EmptyMenuItemName -> "EMPTY_MENU_ITEM_NAME"
            MenuItemNameTooLong -> "MENU_ITEM_NAME_TOO_LONG"
            InvalidPrice -> "INVALID_PRICE"
            EventNotFound -> "EVENT_NOT_FOUND"
            MenuItemNotFound -> "MENU_ITEM_NOT_FOUND"
            MenuItemNameAlreadyTaken -> "MENU_ITEM_NAME_ALREADY_TAKEN"
            EventChangedMeanwhile -> "EVENT_CHANGED_MEANWHILE"
        }
}
