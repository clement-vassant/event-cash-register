package com.massbath.eventcashregister.infrastructure.api

import com.fasterxml.jackson.annotation.JsonInclude
import com.fasterxml.jackson.annotation.JsonProperty
import com.massbath.eventcashregister.application.preparation.EventSummaryView
import com.massbath.eventcashregister.application.preparation.EventView
import com.massbath.eventcashregister.application.preparation.ListMyEvents
import com.massbath.eventcashregister.application.preparation.MenuItemView
import com.massbath.eventcashregister.application.preparation.PrepareAnEvent
import com.massbath.eventcashregister.application.preparation.PrepareAnEventRequest
import com.massbath.eventcashregister.application.preparation.ShowAnEvent
import com.massbath.eventcashregister.application.preparation.StandSetupToCopyView
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventAction
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventStatus
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.api.hateoas.Link
import com.massbath.eventcashregister.infrastructure.api.hateoas.ifPresent
import com.massbath.eventcashregister.infrastructure.api.hateoas.linkTo
import com.massbath.eventcashregister.infrastructure.security.association
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.net.URI
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

data class PrepareAnEventBody(
    val name: String,
    val date: LocalDate,
    val cashFloatCents: Long,
    val volunteerAccessCode: String,
)

data class PreparedEventResponse(
    val id: UUID,
    @get:JsonProperty("_links") val links: SelfLink,
)

data class SelfLink(
    val self: Link,
)

data class EventResponse(
    val id: UUID,
    val name: String,
    val date: LocalDate,
    val cashFloatCents: Long,
    val volunteerAccessCode: String,
    val status: EventStatus,
    // Left out, rather than null, until the stand is closed.
    @get:JsonInclude(JsonInclude.Include.NON_NULL) val closedAt: Instant?,
    val cupDepositCents: Long,
    val lendsCups: Boolean,
    val paymentTerminal: PaymentTerminal,
    val menu: List<MenuItemResponse>,
    // Left out, rather than null, unless the stand is open: there is no cash register to reach.
    @get:JsonInclude(JsonInclude.Include.NON_NULL) val cashRegisterPath: String?,
    // The other events of the association whose stand setup can be copied into this one, in the order of « Mes événements ».
    val standSetupsToCopy: List<StandSetupToCopyResponse>,
    @get:JsonProperty("_links") val links: EventLinks,
)

data class StandSetupToCopyResponse(
    val eventId: UUID,
    val name: String,
    val date: LocalDate,
    val menuItemCount: Int,
    val cupDepositCents: Long,
    val lendsCups: Boolean,
    val paymentTerminal: PaymentTerminal,
    @get:JsonProperty("_links") val links: StandSetupToCopyLinks,
)

@JsonInclude(JsonInclude.Include.NON_NULL)
data class StandSetupToCopyLinks(
    val copyAStandSetup: Link?,
)

@JsonInclude(JsonInclude.Include.NON_NULL)
data class EventLinks(
    val self: Link,
    val addAMenuItem: Link?,
    val startLendingCups: Link?,
    val stopLendingCups: Link?,
    val setTheCupDeposit: Link?,
    val setThePaymentTerminal: Link?,
    val openTheStand: Link?,
    val closeTheStand: Link?,
    val showTheEventReport: Link?,
)

// No self link: a menu item has no route of its own, it is read with its event.
data class MenuItemResponse(
    val id: UUID,
    val name: String,
    val category: Category,
    val priceCents: Long,
    @get:JsonProperty("_links") val links: MenuItemLinks,
)

@JsonInclude(JsonInclude.Include.NON_NULL)
data class MenuItemLinks(
    val reviseAMenuItem: Link?,
    val removeAMenuItem: Link?,
)

data class MyEventsResponse(
    val events: List<EventSummaryResponse>,
    @get:JsonProperty("_links") val links: MyEventsLinks,
)

data class MyEventsLinks(
    val self: Link,
    val prepareAnEvent: Link,
)

data class EventSummaryResponse(
    val id: UUID,
    val name: String,
    val date: LocalDate,
    val status: EventStatus,
    @get:JsonProperty("_links") val links: SelfLink,
)

// A route of the front, not of the API: the page volunteers reach by the QR code.
private fun volunteerCashRegisterPath(eventId: UUID): String = "/caisse/$eventId"

@RestController
@RequestMapping("/api/events")
class EventController(
    private val prepareAnEvent: PrepareAnEvent,
    private val showAnEvent: ShowAnEvent,
    private val listMyEvents: ListMyEvents,
) {
    @GetMapping
    fun list(
        @AuthenticationPrincipal session: Jwt,
    ): MyEventsResponse =
        MyEventsResponse(
            events = listMyEvents(session.association).map { it.toResponse() },
            links = MyEventsLinks(self = linkTo(EventController::list), prepareAnEvent = linkTo(EventController::prepare)),
        )

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun prepare(
        @AuthenticationPrincipal session: Jwt,
        @RequestBody body: PrepareAnEventBody,
    ): ResponseEntity<PreparedEventResponse> {
        val request = PrepareAnEventRequest(body.name, body.date, Money.ofCents(body.cashFloatCents), body.volunteerAccessCode)
        val id = prepareAnEvent(session.association, request)
        val self = linkTo(EventController::show, id.value)
        return ResponseEntity.created(URI.create(self.href)).body(PreparedEventResponse(id.value, SelfLink(self)))
    }

    @GetMapping("/{id}")
    fun show(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable id: UUID,
    ): EventResponse = showAnEvent(session.association, EventId(id)).toResponse()

    private fun EventSummaryView.toResponse(): EventSummaryResponse =
        EventSummaryResponse(id, name, date, status, SelfLink(linkTo(EventController::show, id)))

    private fun EventView.toResponse(): EventResponse =
        EventResponse(
            id = id,
            name = name,
            date = date,
            cashFloatCents = cashFloatCents,
            volunteerAccessCode = volunteerAccessCode,
            status = status,
            closedAt = closedAt,
            cupDepositCents = cupDepositCents,
            lendsCups = lendsCups,
            paymentTerminal = paymentTerminal,
            menu = menu.map { it.toResponse(eventId = id) },
            cashRegisterPath = if (hasAVolunteerCashRegister) volunteerCashRegisterPath(id) else null,
            standSetupsToCopy = standSetupsToCopy.map { it.toResponse(eventId = id) },
            links =
                EventLinks(
                    self = linkTo(EventController::show, id),
                    addAMenuItem = actions.ifPresent(EventAction.ADD_A_MENU_ITEM) { linkTo(MenuController::add, id) },
                    startLendingCups = actions.ifPresent(EventAction.START_LENDING_CUPS) { linkTo(CupLendingController::start, id) },
                    stopLendingCups = actions.ifPresent(EventAction.STOP_LENDING_CUPS) { linkTo(CupLendingController::stop, id) },
                    setTheCupDeposit = actions.ifPresent(EventAction.SET_THE_CUP_DEPOSIT) { linkTo(CupDepositController::set, id) },
                    setThePaymentTerminal =
                        actions.ifPresent(EventAction.SET_THE_PAYMENT_TERMINAL) { linkTo(PaymentTerminalController::set, id) },
                    openTheStand = actions.ifPresent(EventAction.OPEN_THE_STAND) { linkTo(StandOpeningController::open, id) },
                    closeTheStand = actions.ifPresent(EventAction.CLOSE_THE_STAND) { linkTo(StandClosingController::close, id) },
                    showTheEventReport =
                        actions.ifPresent(EventAction.SHOW_THE_EVENT_REPORT) { linkTo(EventReportController::show, id) },
                ),
        )

    private fun StandSetupToCopyView.toResponse(eventId: UUID): StandSetupToCopyResponse =
        StandSetupToCopyResponse(
            eventId = this.eventId,
            name = name,
            date = date,
            menuItemCount = menuItemCount,
            cupDepositCents = cupDepositCents,
            lendsCups = lendsCups,
            paymentTerminal = paymentTerminal,
            links =
                StandSetupToCopyLinks(
                    copyAStandSetup =
                        actions.ifPresent(EventAction.COPY_A_STAND_SETUP) { linkTo(StandSetupController::copy, eventId, this.eventId) },
                ),
        )

    private fun MenuItemView.toResponse(eventId: UUID): MenuItemResponse =
        MenuItemResponse(
            id = id,
            name = name,
            category = category,
            priceCents = priceCents,
            links =
                MenuItemLinks(
                    reviseAMenuItem = actions.ifPresent(EventAction.REVISE_A_MENU_ITEM) { linkTo(MenuController::revise, eventId, id) },
                    removeAMenuItem = actions.ifPresent(EventAction.REMOVE_A_MENU_ITEM) { linkTo(MenuController::remove, eventId, id) },
                ),
        )
}
