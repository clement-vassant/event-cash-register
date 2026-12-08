package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.application.preparation.AddAMenuItem
import com.massbath.eventcashregister.application.preparation.AddAMenuItemRequest
import com.massbath.eventcashregister.application.preparation.RemoveAMenuItem
import com.massbath.eventcashregister.application.preparation.ReviseAMenuItem
import com.massbath.eventcashregister.application.preparation.ReviseAMenuItemRequest
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.api.hateoas.linkTo
import com.massbath.eventcashregister.infrastructure.security.association
import org.springframework.http.ResponseEntity
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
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
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
        @RequestBody body: MenuItemBody,
    ): ResponseEntity<AddedMenuItemResponse> {
        val id =
            addAMenuItem(
                session.association,
                AddAMenuItemRequest(EventId(eventId), body.name, body.category, Money.ofCents(body.priceCents)),
            )
        return ResponseEntity
            .created(URI.create(linkTo(MenuController::revise, eventId, id.value).href))
            .body(AddedMenuItemResponse(id.value))
    }

    @PutMapping("/{itemId}")
    fun revise(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
        @PathVariable itemId: UUID,
        @RequestBody body: MenuItemBody,
    ): ResponseEntity<Unit> {
        reviseAMenuItem(
            session.association,
            ReviseAMenuItemRequest(EventId(eventId), MenuItemId(itemId), body.name, body.category, Money.ofCents(body.priceCents)),
        )
        return ResponseEntity.noContent().build()
    }

    @DeleteMapping("/{itemId}")
    fun remove(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
        @PathVariable itemId: UUID,
    ): ResponseEntity<Unit> {
        removeAMenuItem(session.association, EventId(eventId), MenuItemId(itemId))
        return ResponseEntity.noContent().build()
    }
}
