package com.massbath.eventcashregister.infrastructure.api

import arrow.core.Either
import arrow.core.NonEmptyList
import arrow.core.nonEmptyListOf
import com.massbath.eventcashregister.application.preparation.AddAMenuItem
import com.massbath.eventcashregister.application.preparation.AddAMenuItemRequest
import com.massbath.eventcashregister.application.preparation.MarkAMenuItemSoldOut
import com.massbath.eventcashregister.application.preparation.PutAMenuItemBackOnSale
import com.massbath.eventcashregister.application.preparation.RemoveAMenuItem
import com.massbath.eventcashregister.application.preparation.ReviseAMenuItem
import com.massbath.eventcashregister.application.preparation.ReviseAMenuItemRequest
import com.massbath.eventcashregister.domain.error.BarNotOpen
import com.massbath.eventcashregister.domain.error.EmptyMenuItemName
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.InvalidPrice
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.error.MenuItemNameAlreadyTaken
import com.massbath.eventcashregister.domain.error.MenuItemNameTooLong
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import com.massbath.eventcashregister.domain.error.MenuNoLongerRevisable
import com.massbath.eventcashregister.domain.event.Category
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.transaction.support.TransactionTemplate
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
    private val markAMenuItemSoldOut: MarkAMenuItemSoldOut,
    private val putAMenuItemBackOnSale: PutAMenuItemBackOnSale,
    // Each change reads then saves the whole event: one transaction per request keeps the event locked in between.
    private val transactions: TransactionTemplate,
) {
    private fun <T : Any> inTransaction(change: () -> T): T = transactions.execute { change() }!!

    @PostMapping
    fun add(
        @PathVariable eventId: UUID,
        @RequestBody body: MenuItemBody,
    ): ResponseEntity<Any> =
        inTransaction { addAMenuItem(AddAMenuItemRequest(eventId, body.name, body.category, body.priceCents, body.servedInCup)) }.fold(
            ifLeft = ::refusal,
            ifRight = { id ->
                ResponseEntity
                    .created(URI.create("/api/events/$eventId/menu/items/${id.value}"))
                    .body(AddedMenuItemResponse(id.value))
            },
        )

    @PutMapping("/{itemId}")
    fun revise(
        @PathVariable eventId: UUID,
        @PathVariable itemId: UUID,
        @RequestBody body: MenuItemBody,
    ): ResponseEntity<Any> =
        inTransaction {
            reviseAMenuItem(ReviseAMenuItemRequest(eventId, itemId, body.name, body.category, body.priceCents, body.servedInCup))
        }.noContentOrRefusal()

    @DeleteMapping("/{itemId}")
    fun remove(
        @PathVariable eventId: UUID,
        @PathVariable itemId: UUID,
    ): ResponseEntity<Any> = inTransaction { removeAMenuItem(eventId, itemId) }.mapLeft(::nonEmptyListOf).noContentOrRefusal()

    @PutMapping("/{itemId}/sold-out")
    fun markSoldOut(
        @PathVariable eventId: UUID,
        @PathVariable itemId: UUID,
    ): ResponseEntity<Any> = inTransaction { markAMenuItemSoldOut(eventId, itemId) }.mapLeft(::nonEmptyListOf).noContentOrRefusal()

    @DeleteMapping("/{itemId}/sold-out")
    fun putBackOnSale(
        @PathVariable eventId: UUID,
        @PathVariable itemId: UUID,
    ): ResponseEntity<Any> = inTransaction { putAMenuItemBackOnSale(eventId, itemId) }.mapLeft(::nonEmptyListOf).noContentOrRefusal()

    private fun Either<NonEmptyList<MenuError>, Unit>.noContentOrRefusal(): ResponseEntity<Any> =
        fold(ifLeft = ::refusal, ifRight = { ResponseEntity.noContent().build() })

    // Input errors are the only ones that come several at once, and they share the same status.
    private fun refusal(errors: NonEmptyList<MenuError>): ResponseEntity<Any> =
        ResponseEntity.status(errors.head.status()).body(ErrorsResponse(errors.map { it.code() }))

    private fun MenuError.status(): HttpStatus =
        when (this) {
            EmptyMenuItemName, MenuItemNameTooLong, InvalidPrice -> HttpStatus.BAD_REQUEST
            EventNotFound, MenuItemNotFound -> HttpStatus.NOT_FOUND
            MenuItemNameAlreadyTaken, MenuNoLongerRevisable, BarNotOpen -> HttpStatus.CONFLICT
        }

    private fun MenuError.code(): String =
        when (this) {
            EmptyMenuItemName -> "EMPTY_MENU_ITEM_NAME"
            MenuItemNameTooLong -> "MENU_ITEM_NAME_TOO_LONG"
            InvalidPrice -> "INVALID_PRICE"
            EventNotFound -> "EVENT_NOT_FOUND"
            MenuItemNotFound -> "MENU_ITEM_NOT_FOUND"
            MenuItemNameAlreadyTaken -> "MENU_ITEM_NAME_ALREADY_TAKEN"
            MenuNoLongerRevisable -> "MENU_NO_LONGER_REVISABLE"
            BarNotOpen -> "BAR_NOT_OPEN"
        }
}
