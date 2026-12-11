package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.infrastructure.persistence.ORGANIZER_TOKEN_SECRET
import com.massbath.eventcashregister.testing.TestClock
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import tools.jackson.databind.json.JsonMapper
import java.net.URI
import java.time.Duration
import java.util.Base64
import java.util.UUID

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"
private const val DEVICE_ID_HEADER = "X-Device-Id"

class CashRegisterIntegrationTest : IntegrationTest() {
    private val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""
    private val crepe = """{"name": "Crêpe", "category": "FOOD", "priceCents": 250}"""
    private val candyFloss = """{"name": "Candy floss", "category": "FOOD", "priceCents": 300}"""

    private val leasPhone = UUID.fromString("3f9a1c2e-7b4d-4e8f-a6c1-0d2b5e7f9a13")
    private val tomsPhone = UUID.fromString("b81e4d07-2c6a-4f39-9e5d-7a0c3b6f1e28")

    private data class Stand(
        val id: String,
        val menuItemIds: List<String>,
        // The organizer page of the event, as the organizer reaches it.
        val organizerPage: Link,
    )

    /** Prepares an event as the organizer, adds [items] to its menu and, if [open], opens its stand. */
    private fun givenAStand(
        name: String = "Village fair",
        volunteerAccessCode: String = "4821",
        cashFloatCents: Long = 15_000,
        items: List<String> = listOf(lemonade, crepe),
        cupDepositCents: Long = 0,
        paymentTerminal: String = "AVAILABLE",
        open: Boolean = true,
    ): Stand {
        val organizer = logInAsOrganizer()
        val event =
            mockMvc
                .post("/api/events") {
                    with(bearer(organizer))
                    contentType = MediaType.APPLICATION_JSON
                    content =
                        """
                        {"name": "$name", "date": "2027-06-14",
                         "cashFloatCents": $cashFloatCents, "volunteerAccessCode": "$volunteerAccessCode"}
                        """
                }.andExpect { status { isCreated() } }
                .body()
                .link("self")
        items.forEach { item ->
            follow(follow(event, organizer).body().link("addAMenuItem"), organizer, item).andExpect { status { isCreated() } }
        }
        if (cupDepositCents > 0) {
            follow(follow(event, organizer).body().link("startLendingCups"), organizer).andExpect { status { isNoContent() } }
            follow(follow(event, organizer).body().link("setTheCupDeposit"), organizer, """{"cupDepositCents": $cupDepositCents}""")
                .andExpect { status { isNoContent() } }
        }
        if (paymentTerminal != "AVAILABLE") {
            follow(follow(event, organizer).body().link("setThePaymentTerminal"), organizer, """{"paymentTerminal": "$paymentTerminal"}""")
                .andExpect { status { isNoContent() } }
        }
        if (open) follow(follow(event, organizer).body().link("openTheStand"), organizer).andExpect { status { isNoContent() } }
        val page = follow(event, organizer).body()
        return Stand(page.get("id").asString(), page.get("menu").toList().map { it.get("id").asString() }, event)
    }

    // The cash register is an entry point: the front builds its URLs from the event id of the QR code.
    private fun enter(
        eventId: String,
        accessCode: String,
        phone: UUID = leasPhone,
    ): ResultActionsDsl =
        mockMvc.post("/api/cash-registers/$eventId/session") {
            header(DEVICE_ID_HEADER, phone)
            contentType = MediaType.APPLICATION_JSON
            content = """{"accessCode": "$accessCode"}"""
        }

    /** A request to enter that names no phone, or names it with [deviceId], which is no phone id. */
    private fun enterWithoutAPhoneId(
        eventId: String,
        accessCode: String,
        deviceId: String? = null,
    ): ResultActionsDsl =
        mockMvc.post("/api/cash-registers/$eventId/session") {
            deviceId?.let { header(DEVICE_ID_HEADER, it) }
            contentType = MediaType.APPLICATION_JSON
            content = """{"accessCode": "$accessCode"}"""
        }

    // Refused before the code is looked at: nobody gets in, and the problem lists no business error.
    private fun ResultActionsDsl.isRefusedAsABadRequest(): ResultActionsDsl =
        andExpect {
            status { isBadRequest() }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.title") { value("Bad Request") }
            jsonPath("$.status") { value(400) }
            jsonPath("$.errors") { doesNotExist() }
            jsonPath("$.token") { doesNotExist() }
        }

    private fun ResultActionsDsl.isRefusedForTooManyWrongCodes(): ResultActionsDsl =
        andExpectProblem(
            429,
            "Too many wrong access codes",
            "Too many wrong access codes were typed: try again in a minute.",
            "TOO_MANY_WRONG_ACCESS_CODES",
        )

    /** Returns the volunteer session token. */
    private fun givenAVolunteerIn(
        eventId: String,
        accessCode: String = "4821",
        phone: UUID = leasPhone,
    ): String =
        enter(eventId, accessCode, phone)
            .andExpect { status { isOk() } }
            .body()
            .get("token")
            .asString()

    private fun showTheCashRegister(
        eventId: String,
        token: String? = null,
    ): ResultActionsDsl = mockMvc.get("/api/cash-registers/$eventId") { token?.let { with(bearer(it)) } }

    private fun takeAnOrderLinkOf(
        stand: Stand,
        token: String,
    ): Link = showTheCashRegister(stand.id, token).body().link("takeAnOrder")

    private fun order(
        vararg quantities: Pair<String, Int>,
        cups: Int = 0,
    ): String = """{"quantities": {${quantities.joinToString { (id, quantity) -> "\"$id\": $quantity" }}}, "cups": $cups}"""

    /** The link [relation] of an order of [quantities] and [cups], as the front receives it with the total. */
    private fun orderTotalLinkOf(
        relation: String,
        stand: Stand,
        token: String,
        vararg quantities: Pair<String, Int>,
        cups: Int = 0,
    ): Link =
        follow(takeAnOrderLinkOf(stand, token), token, order(*quantities, cups = cups))
            .andExpect { status { isOk() } }
            .body()
            .link(relation)

    private fun payAnOrderInCashLinkOf(
        stand: Stand,
        token: String,
        vararg quantities: Pair<String, Int>,
        cups: Int = 0,
    ): Link = orderTotalLinkOf("payAnOrderInCash", stand, token, *quantities, cups = cups)

    private fun payAnOrderByCardLinkOf(
        stand: Stand,
        token: String,
        vararg quantities: Pair<String, Int>,
        cups: Int = 0,
    ): Link = orderTotalLinkOf("payAnOrderByCard", stand, token, *quantities, cups = cups)

    // A stand that has no payment terminal gives no link payAnOrderByCard to follow: this refusal is reached by building the URL.
    private fun payByCardWithoutItsLink(
        stand: Stand,
        token: String,
        body: String,
    ): ResultActionsDsl =
        mockMvc.post("/api/cash-registers/${stand.id}/sales/card") {
            with(bearer(token))
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private fun payment(
        saleId: UUID,
        vararg quantities: Pair<String, Int>,
        cups: Int = 0,
    ): String =
        """
        {"saleId": "$saleId", "quantities": {${quantities.joinToString { (id, quantity) -> "\"$id\": $quantity" }}},
         "cups": $cups}
        """

    /** The sale just recorded for [stand], with the link to cancel it. */
    private fun ResultActionsDsl.isTheSale(
        stand: Stand,
        saleId: UUID,
        totalCents: Long,
        paymentMethod: String,
    ): ResultActionsDsl =
        andExpect {
            status { isCreated() }
            content { contentType(MediaType.APPLICATION_JSON) }
            content {
                json(
                    """
                    {
                      "id": "$saleId", "totalCents": $totalCents, "paymentMethod": "$paymentMethod",
                      "_links": {
                        "cancelASale": { "href": "/api/cash-registers/${stand.id}/sales/$saleId/cancellation", "method": "PUT" }
                      }
                    }
                    """,
                    JsonCompareMode.STRICT,
                )
            }
        }

    /** The cancelled sale, which offers nothing more. */
    private fun ResultActionsDsl.isTheCancelledSale(
        saleId: UUID,
        totalCents: Long,
        paymentMethod: String,
    ): ResultActionsDsl =
        andExpect {
            status { isOk() }
            content { contentType(MediaType.APPLICATION_JSON) }
            content {
                json(
                    """{"id": "$saleId", "totalCents": $totalCents, "paymentMethod": "$paymentMethod", "_links": {}}""",
                    JsonCompareMode.STRICT,
                )
            }
        }

    /** Pays 2 lemonades in cash as the sale [saleId] and returns the link to cancel it, as the front receives it. */
    private fun cancelASaleLinkOfACashSale(
        stand: Stand,
        token: String,
        saleId: UUID,
    ): Link {
        val (lemonadeId) = stand.menuItemIds
        return follow(payAnOrderInCashLinkOf(stand, token, lemonadeId to 2), token, payment(saleId, lemonadeId to 2))
            .andExpect { status { isCreated() } }
            .body()
            .link("cancelASale")
    }

    /** Same as [cancelASaleLinkOfACashSale], paid by card. */
    private fun cancelASaleLinkOfACardSale(
        stand: Stand,
        token: String,
        saleId: UUID,
    ): Link {
        val (lemonadeId) = stand.menuItemIds
        return follow(payAnOrderByCardLinkOf(stand, token, lemonadeId to 2), token, payment(saleId, lemonadeId to 2))
            .andExpect { status { isCreated() } }
            .body()
            .link("cancelASale")
    }

    private fun returnCupsLinkOf(
        stand: Stand,
        token: String,
    ): Link = showTheCashRegister(stand.id, token).body().link("returnCups")

    // The phone draws the id of the cup return before it asks for the refund.
    private fun returnedCups(
        cupReturnId: UUID,
        cups: Int,
    ): String = """{"cupReturnId": "$cupReturnId", "cups": $cups}"""

    // A stand that lends no cups, or that is not open, gives no link returnCups to follow: these refusals are reached by building the URL.
    private fun returnCupsWithoutItsLink(
        eventId: String,
        token: String,
        body: String,
    ): ResultActionsDsl =
        mockMvc.post("/api/cash-registers/$eventId/cup-returns") {
            with(bearer(token))
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    /** The cup return just recorded, without links: it offers nothing, and no route reads it back. */
    private fun ResultActionsDsl.isTheCupReturn(
        cupReturnId: UUID,
        cups: Int,
        refundCents: Long,
    ): ResultActionsDsl =
        andExpect {
            status { isCreated() }
            content { contentType(MediaType.APPLICATION_JSON) }
            content {
                json(
                    """{"id": "$cupReturnId", "cups": $cups, "refundCents": $refundCents}""",
                    JsonCompareMode.STRICT,
                )
            }
        }

    private fun ResultActionsDsl.isRefusedAsThereAreNoCupsToReturn(): ResultActionsDsl =
        andExpectProblem(400, "No cups to return", "A cup return counts at least 1 cup.", "NO_CUPS_TO_RETURN")

    /** A volunteer session token signed as the server signs them, for whatever secret or lifetime the test needs. */
    private fun volunteerTokenFor(
        eventId: String,
        secret: String = ORGANIZER_TOKEN_SECRET,
        lifetime: Duration? = Duration.ofHours(12),
    ): String = sessionTokenFor(subject = eventId, secret = secret, scope = "VOLUNTEER", lifetime = lifetime)

    private fun ResultActionsDsl.isTheCashRegisterOf(name: String): ResultActionsDsl =
        andExpect {
            status { isOk() }
            jsonPath("$.eventName") { value(name) }
        }

    // The front reads any 401 of the cash register as an access to enter again with the code.
    private fun ResultActionsDsl.isRefusedForWantOfAVolunteerSession(): ResultActionsDsl =
        andExpect {
            status { isUnauthorized() }
            header { string(HttpHeaders.WWW_AUTHENTICATE, "Bearer") }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.title") { value("Volunteer session required") }
            jsonPath("$.eventName") { doesNotExist() }
            jsonPath("$.menu") { doesNotExist() }
        }

    private fun ResultActionsDsl.andExpectProblem(
        statusCode: Int,
        title: String,
        detail: String,
        code: String,
    ): ResultActionsDsl {
        val instance = andReturn().request.requestURI
        return andExpect {
            status { isEqualTo(statusCode) }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            content {
                json(
                    """
                    {"title": "$title", "status": $statusCode, "detail": "$detail", "instance": "$instance", "errors": ["$code"]}
                    """,
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    private fun ResultActionsDsl.isRefusedAsTheSaleIsNotFound(): ResultActionsDsl =
        andExpectProblem(404, "Sale not found", "This sale does not exist.", "SALE_NOT_FOUND")

    private fun ResultActionsDsl.isRefusedAsTheSaleIsCancelled(): ResultActionsDsl =
        andExpectProblem(409, "Sale cancelled", "This sale is cancelled: its order is paid again as a new sale.", "SALE_CANCELLED")

    // POST /api/cash-registers/{eventId}/session

    @Test
    fun `should give a volunteer who types the right code a session token expiring in 12 hours`() {
        val stand = givenAStand(volunteerAccessCode = "4821")

        enter(stand.id, "4821").andExpect {
            status { isOk() }
            content { contentType(MediaType.APPLICATION_JSON) }
            jsonPath("$.token") { isNotEmpty() }
            jsonPath("$.expiresAt") { value("2027-06-14T20:00:00Z") }
            jsonPath("$.length()") { value(2) }
        }
    }

    @Test
    fun `should give a volunteer session token for the cash register of that event only`() {
        // Given
        val stand = givenAStand()
        val (_, payload, _) = givenAVolunteerIn(stand.id).split(".")

        // When
        val claims = JsonMapper().readTree(Base64.getUrlDecoder().decode(payload))

        // Then
        assertThat(claims.get("sub").asString()).isEqualTo(stand.id)
        assertThat(claims.get("scope").asString()).isEqualTo("VOLUNTEER")
    }

    @Test
    fun `should let a volunteer in with a code that starts with a zero`() {
        val stand = givenAStand(volunteerAccessCode = "0482")

        enter(stand.id, "0482").andExpect { status { isOk() } }
    }

    @Test
    fun `should refuse a wrong code with its error code`() {
        val stand = givenAStand(volunteerAccessCode = "4821")

        enter(stand.id, "1234").andExpectProblem(
            400,
            "Wrong volunteer access code",
            "The volunteer access code does not match.",
            "WRONG_VOLUNTEER_ACCESS_CODE",
        )
    }

    @Test
    fun `should refuse a malformed code as a wrong code`() {
        val stand = givenAStand(volunteerAccessCode = "4821")

        enter(stand.id, "482").andExpectProblem(
            400,
            "Wrong volunteer access code",
            "The volunteer access code does not match.",
            "WRONG_VOLUNTEER_ACCESS_CODE",
        )
    }

    @Test
    fun `should refuse the code of another open stand as a wrong code`() {
        // Given
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        givenAStand(name = "Summer festival", volunteerAccessCode = "7310")

        // When / Then
        enter(villageFair.id, "7310").andExpectProblem(
            400,
            "Wrong volunteer access code",
            "The volunteer access code does not match.",
            "WRONG_VOLUNTEER_ACCESS_CODE",
        )
    }

    @Test
    fun `should refuse to let a volunteer in while the event is in preparation, with its error code`() {
        val stand = givenAStand(volunteerAccessCode = "4821", open = false)

        enter(stand.id, "4821").andExpectProblem(
            409,
            "Event not open",
            "The stand of the event is not open.",
            "EVENT_NOT_OPEN",
        )
    }

    @Test
    fun `should refuse to let a volunteer into the cash register of an unknown event, with its error code`() {
        enter(UNKNOWN_ID, "4821").andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
    }

    @Test
    fun `should refuse the right code on a phone after 5 wrong codes within the minute, with its error code`() {
        // Given
        val stand = givenAStand(volunteerAccessCode = "4821")
        repeat(5) { enter(stand.id, "1234", leasPhone).andExpect { status { isBadRequest() } } }

        // When / Then
        enter(stand.id, "4821", leasPhone).isRefusedForTooManyWrongCodes()
    }

    @Test
    fun `should still let a phone in after 4 wrong codes within the minute`() {
        // Given
        val stand = givenAStand(volunteerAccessCode = "4821")
        repeat(4) { enter(stand.id, "1234", leasPhone).andExpect { status { isBadRequest() } } }

        // When / Then
        enter(stand.id, "4821", leasPhone).andExpect { status { isOk() } }
    }

    @Test
    fun `should let another phone in while a phone is refused for too many wrong codes`() {
        // Given
        val stand = givenAStand(volunteerAccessCode = "4821")
        repeat(5) { enter(stand.id, "1234", leasPhone).andExpect { status { isBadRequest() } } }

        // When / Then
        enter(stand.id, "4821", tomsPhone).andExpect { status { isOk() } }
    }

    @Test
    fun `should let the phone in again a minute after the first of its 5 wrong codes`() {
        // Given 5 wrong codes typed from 8:00:00, 10 seconds apart
        val stand = givenAStand(volunteerAccessCode = "4821")
        repeat(5) { typed ->
            if (typed > 0) clock.advanceBy(Duration.ofSeconds(10))
            enter(stand.id, "1234", leasPhone).andExpect { status { isBadRequest() } }
        }

        // When at 8:01:00
        clock.setTo(TestClock.START.plus(Duration.ofMinutes(1)))

        // Then
        enter(stand.id, "4821", leasPhone).andExpect { status { isOk() } }
    }

    @Test
    fun `should not count the codes typed while the phone is refused, so it gets in a minute after the first wrong one`() {
        // Given 5 wrong codes at 8:00:00, then 5 more typed at 8:00:30 while the phone is refused
        val stand = givenAStand(volunteerAccessCode = "4821")
        repeat(5) { enter(stand.id, "1234", leasPhone).andExpect { status { isBadRequest() } } }
        clock.advanceBy(Duration.ofSeconds(30))
        repeat(5) { enter(stand.id, "1234", leasPhone).isRefusedForTooManyWrongCodes() }

        // When at 8:01:00
        clock.setTo(TestClock.START.plus(Duration.ofMinutes(1)))

        // Then
        enter(stand.id, "4821", leasPhone).andExpect { status { isOk() } }
    }

    @Test
    fun `should not count against a stand the wrong codes typed for another stand`() {
        // Given Léa typed 5 wrong codes for the summer festival
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310")
        repeat(5) { enter(summerFestival.id, "1234", leasPhone).andExpect { status { isBadRequest() } } }

        // When / Then
        enter(villageFair.id, "4821", leasPhone).andExpect { status { isOk() } }
    }

    @Test
    fun `should count a request to enter that cannot be read as a wrong code`() {
        // Given
        val stand = givenAStand(volunteerAccessCode = "4821")
        repeat(5) {
            mockMvc
                .post("/api/cash-registers/${stand.id}/session") {
                    header(DEVICE_ID_HEADER, leasPhone)
                    contentType = MediaType.APPLICATION_JSON
                    content = """{"accessCode": """
                }.andExpect { status { isBadRequest() } }
        }

        // When / Then
        enter(stand.id, "4821", leasPhone).isRefusedForTooManyWrongCodes()
    }

    @Test
    fun `should refuse an entry asked through an encoded path once the limit is reached`() {
        // Given
        val stand = givenAStand(volunteerAccessCode = "4821")
        repeat(5) { enter(stand.id, "1234", leasPhone).andExpect { status { isBadRequest() } } }

        // When the path is written "sessio%6E", which the controller still reads as "session"
        val entry =
            mockMvc.post(URI.create("/api/cash-registers/${stand.id}/sessio%6E")) {
                header(DEVICE_ID_HEADER, leasPhone)
                contentType = MediaType.APPLICATION_JSON
                content = """{"accessCode": "4821"}"""
            }

        // Then
        entry.andExpect { status { isTooManyRequests() } }
    }

    @Test
    fun `should refuse the right code on every phone after 30 wrong codes within the minute from several phones`() {
        // Given 30 wrong codes typed from 6 phones
        val stand = givenAStand(volunteerAccessCode = "4821")
        repeat(6) {
            val phone = UUID.randomUUID()
            repeat(5) { enter(stand.id, "1234", phone).andExpect { status { isBadRequest() } } }
        }

        // When / Then
        enter(stand.id, "4821", tomsPhone).isRefusedForTooManyWrongCodes()
    }

    @Test
    fun `should refuse a request to enter that does not name the phone it comes from, and let nobody in`() {
        val stand = givenAStand(volunteerAccessCode = "4821")

        enterWithoutAPhoneId(stand.id, "4821").isRefusedAsABadRequest()
    }

    @Test
    fun `should refuse a request to enter from a phone whose id is not a UUID, and let nobody in`() {
        val stand = givenAStand(volunteerAccessCode = "4821")

        enterWithoutAPhoneId(stand.id, "4821", deviceId = "leas-phone").isRefusedAsABadRequest()
    }

    // GET /api/cash-registers/{eventId}

    @Test
    fun `should show the name, menu in order, cup deposit and link to take an order of the cash register, and nothing of the organizer`() {
        // Given
        val stand =
            givenAStand(name = "Village fair", volunteerAccessCode = "4821", cashFloatCents = 15_000, items = listOf(lemonade, crepe))
        val (lemonadeId, crepeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id, "4821")

        // When / Then
        showTheCashRegister(stand.id, token).andExpect {
            status { isOk() }
            content {
                json(
                    """
                    {
                      "eventName": "Village fair",
                      "menu": [
                        { "id": "$lemonadeId", "name": "Lemonade 25 cl", "priceCents": 200 },
                        { "id": "$crepeId", "name": "Crêpe", "priceCents": 250 }
                      ],
                      "lendsCups": false,
                      "cupDepositCents": 0,
                      "_links": {
                        "takeAnOrder": { "href": "/api/cash-registers/${stand.id}/order-total", "method": "POST" }
                      }
                    }
                    """,
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    @Test
    fun `should show the cup deposit of a stand that lends cups in its cash register`() {
        // Given
        val stand = givenAStand(cupDepositCents = 100)
        val token = givenAVolunteerIn(stand.id)

        // When / Then
        showTheCashRegister(stand.id, token).andExpect {
            status { isOk() }
            jsonPath("$.lendsCups") { value(true) }
            jsonPath("$.cupDepositCents") { value(100) }
        }
    }

    // Link returnCups of the cash register: only a stand that lends cups refunds returned cups

    @Test
    fun `should offer to return cups, next to taking an order, in the cash register of a stand that lends cups`() {
        // Given
        val stand = givenAStand(cupDepositCents = 100)
        val token = givenAVolunteerIn(stand.id)

        // When / Then
        showTheCashRegister(stand.id, token).andExpect {
            status { isOk() }
            content {
                json(
                    """
                    {
                      "_links": {
                        "takeAnOrder": { "href": "/api/cash-registers/${stand.id}/order-total", "method": "POST" },
                        "returnCups": { "href": "/api/cash-registers/${stand.id}/cup-returns", "method": "POST" }
                      }
                    }
                    """,
                )
            }
            jsonPath("$._links.length()") { value(2) }
        }
    }

    @Test
    fun `should not offer to return cups in the cash register of a stand that lends no cups`() {
        // Given
        val stand = givenAStand(cupDepositCents = 0)
        val token = givenAVolunteerIn(stand.id)

        // When / Then
        showTheCashRegister(stand.id, token).andExpect {
            status { isOk() }
            jsonPath("$._links.takeAnOrder.href") { value("/api/cash-registers/${stand.id}/order-total") }
            jsonPath("$._links.returnCups") { doesNotExist() }
        }
    }

    @Test
    fun `should let a volunteer come back to the cash register an hour later without typing the code`() {
        // Given
        val stand = givenAStand(name = "Village fair")
        val token = givenAVolunteerIn(stand.id)

        // When
        clock.advanceBy(Duration.ofHours(1))

        // Then
        showTheCashRegister(stand.id, token).isTheCashRegisterOf("Village fair")
    }

    @Test
    fun `should still show the cash register just before the volunteer session expires`() {
        val stand = givenAStand(name = "Village fair")
        val token = givenAVolunteerIn(stand.id)

        clock.advanceBy(Duration.ofHours(12).minusSeconds(1))

        showTheCashRegister(stand.id, token).isTheCashRegisterOf("Village fair")
    }

    @Test
    fun `should let two phones be in the same cash register at once`() {
        // Given
        val stand = givenAStand(name = "Village fair")
        val leasToken = givenAVolunteerIn(stand.id, phone = leasPhone)

        // When
        val tomsToken = givenAVolunteerIn(stand.id, phone = tomsPhone)

        // Then
        showTheCashRegister(stand.id, leasToken).isTheCashRegisterOf("Village fair")
        showTheCashRegister(stand.id, tomsToken).isTheCashRegisterOf("Village fair")
    }

    @Test
    fun `should keep showing the cash register to a volunteer already in after 30 wrong codes within the minute`() {
        // Given a volunteer in, then 30 wrong codes typed from 6 phones
        val stand = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val token = givenAVolunteerIn(stand.id)
        repeat(6) {
            val phone = UUID.randomUUID()
            repeat(5) { enter(stand.id, "1234", phone).andExpect { status { isBadRequest() } } }
        }

        // When / Then
        showTheCashRegister(stand.id, token).isTheCashRegisterOf("Village fair")
        enter(stand.id, "4821", tomsPhone).andExpect { status { isTooManyRequests() } }
    }

    @Test
    fun `should refuse to show the cash register of an unknown event with its error code`() {
        showTheCashRegister(UNKNOWN_ID, volunteerTokenFor(UNKNOWN_ID))
            .andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
    }

    // Scenario Outline: A session that does not open the cash register

    @Test
    fun `should refuse to show the cash register without a volunteer session`() {
        val stand = givenAStand()

        showTheCashRegister(stand.id).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to show the cash register to an expired volunteer session`() {
        // Given
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)

        // When
        clock.advanceBy(Duration.ofHours(12).plusSeconds(1))

        // Then
        showTheCashRegister(stand.id, token).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to show the cash register to a tampered volunteer session`() {
        // Given a volunteer session of the summer festival, whose subject is changed to the village fair
        val villageFair = givenAStand(name = "Village fair")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310")
        val (header, payload, signature) = givenAVolunteerIn(summerFestival.id, "7310").split(".")
        val retargeted = String(Base64.getUrlDecoder().decode(payload)).replace(summerFestival.id, villageFair.id)
        val tampered = "$header.${Base64.getUrlEncoder().withoutPadding().encodeToString(retargeted.toByteArray())}.$signature"

        // When / Then
        showTheCashRegister(villageFair.id, tampered).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to show the cash register to a volunteer session signed by someone else`() {
        val stand = givenAStand()
        val forged = volunteerTokenFor(stand.id, secret = "another-secret-at-least-32-bytes-long!!")

        showTheCashRegister(stand.id, forged).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to show the cash register to a volunteer session without expiry`() {
        val stand = givenAStand()
        val everlasting = volunteerTokenFor(stand.id, lifetime = null)

        showTheCashRegister(stand.id, everlasting).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to show the cash register of a stand to the volunteer session of another stand`() {
        // Given
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310")
        val villageFairToken = givenAVolunteerIn(villageFair.id, "4821")

        // When / Then
        showTheCashRegister(summerFestival.id, villageFairToken).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to show the cash register to an organizer session`() {
        val stand = givenAStand()

        showTheCashRegister(stand.id, logInAsOrganizer()).isRefusedForWantOfAVolunteerSession()
    }

    // POST /api/cash-registers/{eventId}/order-total, followed from the link takeAnOrder of the cash register

    @Test
    fun `should total an order of items at their menu price, in the order of the menu, plus its cups at the cup deposit`() {
        // Given
        val stand = givenAStand(items = listOf(lemonade, crepe), cupDepositCents = 100)
        val (lemonadeId, crepeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)

        // When
        val total = follow(takeAnOrderLinkOf(stand, token), token, order(crepeId to 1, lemonadeId to 2, cups = 2))

        // Then
        total.andExpect {
            status { isOk() }
            content { contentType(MediaType.APPLICATION_JSON) }
            content {
                json(
                    """
                    {
                      "lines": [
                        { "menuItemId": "$lemonadeId", "name": "Lemonade 25 cl", "priceCents": 200, "quantity": 2, "amountCents": 400 },
                        { "menuItemId": "$crepeId", "name": "Crêpe", "priceCents": 250, "quantity": 1, "amountCents": 250 }
                      ],
                      "cups": 2,
                      "cupDepositCents": 100,
                      "cupDepositTotalCents": 200,
                      "totalCents": 850,
                      "_links": {
                        "payAnOrderInCash": { "href": "/api/cash-registers/${stand.id}/sales/cash", "method": "POST" },
                        "payAnOrderByCard": { "href": "/api/cash-registers/${stand.id}/sales/card", "method": "POST" }
                      }
                    }
                    """,
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    @Test
    fun `should refuse an order of an item that is not on the menu of the stand, with its error code`() {
        // Given
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310", items = listOf(candyFloss))
        val candyFlossId = summerFestival.menuItemIds.single()
        val token = givenAVolunteerIn(villageFair.id, "4821")

        // When / Then
        follow(takeAnOrderLinkOf(villageFair, token), token, order(candyFlossId to 1)).andExpectProblem(
            404,
            "Menu item not found",
            "The menu has no item with the id $candyFlossId.",
            "MENU_ITEM_NOT_FOUND",
        )
    }

    @Test
    fun `should refuse cups on a stand that lends none, with its error code`() {
        // Given
        val stand = givenAStand(cupDepositCents = 0)
        val (lemonadeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)

        // When / Then
        follow(takeAnOrderLinkOf(stand, token), token, order(lemonadeId to 1, cups = 1)).andExpectProblem(
            400,
            "Stand lends no cups",
            "The stand lends no cups.",
            "STAND_LENDS_NO_CUPS",
        )
    }

    @Test
    fun `should refuse an item ordered 0 times, with its error code`() {
        // Given
        val stand = givenAStand()
        val (lemonadeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)

        // When / Then
        follow(takeAnOrderLinkOf(stand, token), token, order(lemonadeId to 0)).andExpectProblem(
            400,
            "Invalid quantity",
            "An item of an order counts at least 1.",
            "INVALID_QUANTITY",
        )
    }

    @Test
    fun `should refuse a negative number of cups, with its error code`() {
        // Given
        val stand = givenAStand(cupDepositCents = 100)
        val (lemonadeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)

        // When / Then
        follow(takeAnOrderLinkOf(stand, token), token, order(lemonadeId to 1, cups = -1)).andExpectProblem(
            400,
            "Invalid cup count",
            "The number of cups of an order cannot be negative.",
            "INVALID_CUP_COUNT",
        )
    }

    @Test
    fun `should refuse to total an order without a volunteer session`() {
        // Given
        val stand = givenAStand()
        val (lemonadeId) = stand.menuItemIds
        val link = takeAnOrderLinkOf(stand, givenAVolunteerIn(stand.id))

        // When / Then
        follow(link, token = null, body = order(lemonadeId to 1)).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to total an order for an organizer session`() {
        // Given
        val stand = givenAStand()
        val (lemonadeId) = stand.menuItemIds
        val link = takeAnOrderLinkOf(stand, givenAVolunteerIn(stand.id))

        // When / Then
        follow(link, logInAsOrganizer(), order(lemonadeId to 1)).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to total an order of a stand for the volunteer session of another stand`() {
        // Given
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310")
        val (lemonadeId) = villageFair.menuItemIds
        val link = takeAnOrderLinkOf(villageFair, givenAVolunteerIn(villageFair.id, "4821"))
        val summerFestivalToken = givenAVolunteerIn(summerFestival.id, "7310")

        // When / Then
        follow(link, summerFestivalToken, order(lemonadeId to 1)).isRefusedForWantOfAVolunteerSession()
    }

    // Links payAnOrderInCash and payAnOrderByCard of the order total: an empty order cannot be paid

    @Test
    fun `should offer to pay in cash and by card an order of cups without any item`() {
        // Given
        val stand = givenAStand(cupDepositCents = 100)
        val token = givenAVolunteerIn(stand.id)

        // When
        val total = follow(takeAnOrderLinkOf(stand, token), token, order(cups = 1))

        // Then
        total.andExpect {
            status { isOk() }
            jsonPath("$._links.payAnOrderInCash.href") { value("/api/cash-registers/${stand.id}/sales/cash") }
            jsonPath("$._links.payAnOrderInCash.method") { value("POST") }
            jsonPath("$._links.payAnOrderByCard.href") { value("/api/cash-registers/${stand.id}/sales/card") }
            jsonPath("$._links.payAnOrderByCard.method") { value("POST") }
        }
    }

    @Test
    fun `should offer neither cash nor card for an empty order`() {
        // Given
        val stand = givenAStand(cupDepositCents = 100)
        val token = givenAVolunteerIn(stand.id)

        // When
        val total = follow(takeAnOrderLinkOf(stand, token), token, order())

        // Then
        total.andExpect {
            status { isOk() }
            jsonPath("$.totalCents") { value(0) }
            jsonPath("$._links.payAnOrderInCash") { doesNotExist() }
            jsonPath("$._links.payAnOrderByCard") { doesNotExist() }
        }
    }

    // Link payAnOrderByCard of the order total: card is offered only at a stand that has a payment terminal

    @Test
    fun `should offer to pay in cash only an order of a stand that has no payment terminal`() {
        // Given
        val stand = givenAStand(items = listOf(lemonade, crepe), paymentTerminal = "NONE")
        val (_, crepeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)

        // When
        val total = follow(takeAnOrderLinkOf(stand, token), token, order(crepeId to 1))

        // Then
        total.andExpect {
            status { isOk() }
            jsonPath("$.totalCents") { value(250) }
            jsonPath("$._links.payAnOrderInCash.href") { value("/api/cash-registers/${stand.id}/sales/cash") }
            jsonPath("$._links.payAnOrderInCash.method") { value("POST") }
            jsonPath("$._links.payAnOrderByCard") { doesNotExist() }
        }
    }

    // POST /api/cash-registers/{eventId}/sales/cash, followed from the link payAnOrderInCash of the order total

    @Test
    fun `should record an order paid in cash and answer the sale with its id, total, payment method and link to cancel it`() {
        // Given
        val stand = givenAStand(items = listOf(lemonade, crepe), cupDepositCents = 100)
        val (lemonadeId, crepeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)
        val payAnOrderInCash = payAnOrderInCashLinkOf(stand, token, lemonadeId to 2, crepeId to 1, cups = 2)
        val saleId = UUID.randomUUID()

        // When
        val sale = follow(payAnOrderInCash, token, payment(saleId, lemonadeId to 2, crepeId to 1, cups = 2))

        // Then
        sale.isTheSale(stand, saleId, totalCents = 850, paymentMethod = "CASH")
    }

    @Test
    fun `should answer the same sale when the same order is paid in cash again after the answer was lost`() {
        // Given
        val stand = givenAStand(items = listOf(lemonade, crepe))
        val (lemonadeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)
        val payAnOrderInCash = payAnOrderInCashLinkOf(stand, token, lemonadeId to 2)
        val saleId = UUID.randomUUID()
        follow(payAnOrderInCash, token, payment(saleId, lemonadeId to 2)).andExpect { status { isCreated() } }

        // When
        val replay = follow(payAnOrderInCash, token, payment(saleId, lemonadeId to 2))

        // Then
        replay.isTheSale(stand, saleId, totalCents = 400, paymentMethod = "CASH")
    }

    @Test
    fun `should refuse another order paid in cash under a sale id already recorded, with its error code`() {
        // Given
        val stand = givenAStand(items = listOf(lemonade, crepe))
        val (lemonadeId, crepeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)
        val payAnOrderInCash = payAnOrderInCashLinkOf(stand, token, lemonadeId to 2)
        val saleId = UUID.randomUUID()
        follow(payAnOrderInCash, token, payment(saleId, lemonadeId to 2)).andExpect { status { isCreated() } }

        // When / Then
        follow(payAnOrderInCash, token, payment(saleId, crepeId to 1)).andExpectProblem(
            409,
            "Sale already recorded",
            "Another order was already paid under this sale id.",
            "SALE_ALREADY_RECORDED",
        )
    }

    @Test
    fun `should refuse to pay an empty order in cash, with its error code`() {
        // Given the link to pay of an order of the same stand, as an empty order offers none
        val stand = givenAStand()
        val (lemonadeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)
        val payAnOrderInCash = payAnOrderInCashLinkOf(stand, token, lemonadeId to 1)

        // When / Then
        follow(payAnOrderInCash, token, payment(UUID.randomUUID(), cups = 0)).andExpectProblem(
            400,
            "Nothing to pay",
            "An empty order has nothing to pay.",
            "NOTHING_TO_PAY",
        )
    }

    @Test
    fun `should refuse to pay in cash an item that is not on the menu of the stand, with its error code`() {
        // Given
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310", items = listOf(candyFloss))
        val (lemonadeId) = villageFair.menuItemIds
        val candyFlossId = summerFestival.menuItemIds.single()
        val token = givenAVolunteerIn(villageFair.id, "4821")
        val payAnOrderInCash = payAnOrderInCashLinkOf(villageFair, token, lemonadeId to 1)

        // When / Then
        follow(payAnOrderInCash, token, payment(UUID.randomUUID(), candyFlossId to 1)).andExpectProblem(
            404,
            "Menu item not found",
            "The menu has no item with the id $candyFlossId.",
            "MENU_ITEM_NOT_FOUND",
        )
    }

    @Test
    fun `should refuse to pay an order in cash without a volunteer session`() {
        // Given
        val stand = givenAStand()
        val (lemonadeId) = stand.menuItemIds
        val payAnOrderInCash = payAnOrderInCashLinkOf(stand, givenAVolunteerIn(stand.id), lemonadeId to 1)

        // When / Then
        follow(payAnOrderInCash, token = null, body = payment(UUID.randomUUID(), lemonadeId to 1)).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to pay in cash an order of a stand for the volunteer session of another stand`() {
        // Given
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310")
        val (lemonadeId) = villageFair.menuItemIds
        val payAnOrderInCash = payAnOrderInCashLinkOf(villageFair, givenAVolunteerIn(villageFair.id, "4821"), lemonadeId to 1)
        val summerFestivalToken = givenAVolunteerIn(summerFestival.id, "7310")

        // When / Then
        follow(payAnOrderInCash, summerFestivalToken, payment(UUID.randomUUID(), lemonadeId to 1)).isRefusedForWantOfAVolunteerSession()
    }

    // POST /api/cash-registers/{eventId}/sales/card, followed from the link payAnOrderByCard of the order total

    @Test
    fun `should record an order paid by card and answer the sale with its id, total, payment method and link to cancel it`() {
        // Given
        val stand = givenAStand(items = listOf(lemonade, crepe), cupDepositCents = 100)
        val (lemonadeId, crepeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)
        val payAnOrderByCard = payAnOrderByCardLinkOf(stand, token, lemonadeId to 2, crepeId to 1, cups = 2)
        val saleId = UUID.randomUUID()

        // When
        val sale = follow(payAnOrderByCard, token, payment(saleId, lemonadeId to 2, crepeId to 1, cups = 2))

        // Then
        sale.isTheSale(stand, saleId, totalCents = 850, paymentMethod = "CARD")
    }

    @Test
    fun `should answer the same sale when the same order is paid by card again after the answer was lost`() {
        // Given
        val stand = givenAStand(items = listOf(lemonade, crepe))
        val (lemonadeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)
        val payAnOrderByCard = payAnOrderByCardLinkOf(stand, token, lemonadeId to 2)
        val saleId = UUID.randomUUID()
        follow(payAnOrderByCard, token, payment(saleId, lemonadeId to 2)).andExpect { status { isCreated() } }

        // When
        val replay = follow(payAnOrderByCard, token, payment(saleId, lemonadeId to 2))

        // Then
        replay.isTheSale(stand, saleId, totalCents = 400, paymentMethod = "CARD")
    }

    @Test
    fun `should refuse to pay by card a sale already paid in cash, with its error code`() {
        // Given
        val stand = givenAStand(items = listOf(lemonade, crepe))
        val (lemonadeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)
        val saleId = UUID.randomUUID()
        follow(payAnOrderInCashLinkOf(stand, token, lemonadeId to 2), token, payment(saleId, lemonadeId to 2))
            .andExpect { status { isCreated() } }

        // When / Then
        follow(payAnOrderByCardLinkOf(stand, token, lemonadeId to 2), token, payment(saleId, lemonadeId to 2)).andExpectProblem(
            409,
            "Sale already recorded",
            "Another order was already paid under this sale id.",
            "SALE_ALREADY_RECORDED",
        )
    }

    @Test
    fun `should refuse to pay an empty order by card, with its error code`() {
        // Given the link to pay of an order of the same stand, as an empty order offers none
        val stand = givenAStand()
        val (lemonadeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)
        val payAnOrderByCard = payAnOrderByCardLinkOf(stand, token, lemonadeId to 1)

        // When / Then
        follow(payAnOrderByCard, token, payment(UUID.randomUUID(), cups = 0)).andExpectProblem(
            400,
            "Nothing to pay",
            "An empty order has nothing to pay.",
            "NOTHING_TO_PAY",
        )
    }

    @Test
    fun `should refuse to pay by card an item that is not on the menu of the stand, with its error code`() {
        // Given
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310", items = listOf(candyFloss))
        val (lemonadeId) = villageFair.menuItemIds
        val candyFlossId = summerFestival.menuItemIds.single()
        val token = givenAVolunteerIn(villageFair.id, "4821")
        val payAnOrderByCard = payAnOrderByCardLinkOf(villageFair, token, lemonadeId to 1)

        // When / Then
        follow(payAnOrderByCard, token, payment(UUID.randomUUID(), candyFlossId to 1)).andExpectProblem(
            404,
            "Menu item not found",
            "The menu has no item with the id $candyFlossId.",
            "MENU_ITEM_NOT_FOUND",
        )
    }

    @Test
    fun `should refuse a card payment at a stand that has no payment terminal, with its error code, and record no sale`() {
        // Given
        val stand = givenAStand(items = listOf(lemonade, crepe), paymentTerminal = "NONE")
        val (_, crepeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)
        val saleId = UUID.randomUUID()

        // When
        val refusal = payByCardWithoutItsLink(stand, token, payment(saleId, crepeId to 1))

        // Then
        refusal.andExpectProblem(
            400,
            "Stand takes no card payments",
            "The stand has no payment terminal: it takes no card payments.",
            "STAND_TAKES_NO_CARD_PAYMENTS",
        )
        // No sale holds this id: the same order is then paid in cash under it, which a recorded card sale would refuse.
        follow(payAnOrderInCashLinkOf(stand, token, crepeId to 1), token, payment(saleId, crepeId to 1))
            .isTheSale(stand, saleId, totalCents = 250, paymentMethod = "CASH")
    }

    @Test
    fun `should refuse an empty order paid by card at a stand that has no payment terminal as it takes no card payments`() {
        // Given
        val stand = givenAStand(paymentTerminal = "NONE")
        val token = givenAVolunteerIn(stand.id)

        // When / Then the payment terminal is checked before the order: not NOTHING_TO_PAY
        payByCardWithoutItsLink(stand, token, payment(UUID.randomUUID(), cups = 0)).andExpectProblem(
            400,
            "Stand takes no card payments",
            "The stand has no payment terminal: it takes no card payments.",
            "STAND_TAKES_NO_CARD_PAYMENTS",
        )
    }

    @Test
    fun `should refuse to pay an order by card without a volunteer session`() {
        // Given
        val stand = givenAStand()
        val (lemonadeId) = stand.menuItemIds
        val payAnOrderByCard = payAnOrderByCardLinkOf(stand, givenAVolunteerIn(stand.id), lemonadeId to 1)

        // When / Then
        follow(payAnOrderByCard, token = null, body = payment(UUID.randomUUID(), lemonadeId to 1)).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to pay by card an order of a stand for the volunteer session of another stand`() {
        // Given
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310")
        val (lemonadeId) = villageFair.menuItemIds
        val payAnOrderByCard = payAnOrderByCardLinkOf(villageFair, givenAVolunteerIn(villageFair.id, "4821"), lemonadeId to 1)
        val summerFestivalToken = givenAVolunteerIn(summerFestival.id, "7310")

        // When / Then
        follow(payAnOrderByCard, summerFestivalToken, payment(UUID.randomUUID(), lemonadeId to 1)).isRefusedForWantOfAVolunteerSession()
    }

    // PUT /api/cash-registers/{eventId}/sales/{saleId}/cancellation, followed from the link cancelASale of the sale just recorded

    @Test
    fun `should cancel a sale paid in cash and answer it with its id, total and payment method, without any link`() {
        // Given
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)
        val saleId = UUID.randomUUID()
        val cancelASale = cancelASaleLinkOfACashSale(stand, token, saleId)

        // When
        val cancelled = follow(cancelASale, token)

        // Then
        cancelled.isTheCancelledSale(saleId, totalCents = 400, paymentMethod = "CASH")
    }

    @Test
    fun `should cancel a sale paid by card and answer it with its id, total and payment method, without any link`() {
        // Given
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)
        val saleId = UUID.randomUUID()
        val cancelASale = cancelASaleLinkOfACardSale(stand, token, saleId)

        // When
        val cancelled = follow(cancelASale, token)

        // Then
        cancelled.isTheCancelledSale(saleId, totalCents = 400, paymentMethod = "CARD")
    }

    @Test
    fun `should refuse to cancel a sale already cancelled, with its error code`() {
        // Given
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)
        val saleId = UUID.randomUUID()
        val cancelASale = cancelASaleLinkOfACashSale(stand, token, saleId)
        follow(cancelASale, token).andExpect { status { isOk() } }

        // When
        val again = follow(cancelASale, token)

        // Then
        again.andExpectProblem(409, "Sale already cancelled", "This sale is already cancelled.", "SALE_ALREADY_CANCELLED")
    }

    @Test
    fun `should refuse to cancel a sale that was never recorded, with its error code`() {
        // Given the link of a recorded sale, pointed at a sale id that was never recorded, as no link leads there
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)
        val saleId = UUID.randomUUID()
        val cancelASale = cancelASaleLinkOfACashSale(stand, token, saleId)
        val cancelAnUnknownSale = cancelASale.copy(href = cancelASale.href.replace(saleId.toString(), UNKNOWN_ID))

        // When / Then
        follow(cancelAnUnknownSale, token).isRefusedAsTheSaleIsNotFound()
    }

    @Test
    fun `should refuse to cancel the sale of another stand, with its error code, and leave it not cancelled`() {
        // Given the link to cancel a sale of the summer festival, pointed at the cash register of the village fair
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310")
        val villageFairToken = givenAVolunteerIn(villageFair.id, "4821")
        val summerFestivalToken = givenAVolunteerIn(summerFestival.id, "7310")
        val saleId = UUID.randomUUID()
        val cancelASale = cancelASaleLinkOfACashSale(summerFestival, summerFestivalToken, saleId)
        val cancelItFromTheVillageFair = cancelASale.copy(href = cancelASale.href.replace(summerFestival.id, villageFair.id))

        // When / Then
        follow(cancelItFromTheVillageFair, villageFairToken).isRefusedAsTheSaleIsNotFound()
        // Paying it again still answers the sale, which a cancelled sale would refuse.
        val (lemonadeId) = summerFestival.menuItemIds
        val payAnOrderInCash = payAnOrderInCashLinkOf(summerFestival, summerFestivalToken, lemonadeId to 2)
        follow(payAnOrderInCash, summerFestivalToken, payment(saleId, lemonadeId to 2))
            .isTheSale(summerFestival, saleId, totalCents = 400, paymentMethod = "CASH")
    }

    @Test
    fun `should refuse the same order paid in cash under the id of a cancelled sale, with its error code`() {
        // Given
        val stand = givenAStand()
        val (lemonadeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)
        val saleId = UUID.randomUUID()
        follow(cancelASaleLinkOfACashSale(stand, token, saleId), token).andExpect { status { isOk() } }

        // When / Then
        follow(payAnOrderInCashLinkOf(stand, token, lemonadeId to 2), token, payment(saleId, lemonadeId to 2))
            .isRefusedAsTheSaleIsCancelled()
    }

    @Test
    fun `should refuse the same order paid by card under the id of a cancelled sale, with its error code`() {
        // Given
        val stand = givenAStand()
        val (lemonadeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id)
        val saleId = UUID.randomUUID()
        follow(cancelASaleLinkOfACardSale(stand, token, saleId), token).andExpect { status { isOk() } }

        // When / Then
        follow(payAnOrderByCardLinkOf(stand, token, lemonadeId to 2), token, payment(saleId, lemonadeId to 2))
            .isRefusedAsTheSaleIsCancelled()
    }

    @Test
    fun `should refuse to cancel a sale without a volunteer session`() {
        // Given
        val stand = givenAStand()
        val cancelASale = cancelASaleLinkOfACashSale(stand, givenAVolunteerIn(stand.id), UUID.randomUUID())

        // When / Then
        follow(cancelASale, token = null).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to cancel a sale for an organizer session`() {
        // Given
        val stand = givenAStand()
        val cancelASale = cancelASaleLinkOfACashSale(stand, givenAVolunteerIn(stand.id), UUID.randomUUID())

        // When / Then
        follow(cancelASale, logInAsOrganizer()).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to cancel a sale of a stand for the volunteer session of another stand, and leave it to cancel`() {
        // Given
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310")
        val villageFairToken = givenAVolunteerIn(villageFair.id, "4821")
        val saleId = UUID.randomUUID()
        val cancelASale = cancelASaleLinkOfACashSale(villageFair, villageFairToken, saleId)
        val summerFestivalToken = givenAVolunteerIn(summerFestival.id, "7310")

        // When / Then
        follow(cancelASale, summerFestivalToken).isRefusedForWantOfAVolunteerSession()
        follow(cancelASale, villageFairToken).isTheCancelledSale(saleId, totalCents = 400, paymentMethod = "CASH")
    }

    // POST /api/cash-registers/{eventId}/cup-returns, followed from the link returnCups of the cash register

    @Test
    fun `should record returned cups and answer the cup return with its id, number of cups and refund, without any link`() {
        // Given
        val stand = givenAStand(cupDepositCents = 100)
        val token = givenAVolunteerIn(stand.id)
        val returnCups = returnCupsLinkOf(stand, token)
        val cupReturnId = UUID.randomUUID()

        // When
        val cupReturn = follow(returnCups, token, returnedCups(cupReturnId, cups = 2))

        // Then
        cupReturn.isTheCupReturn(cupReturnId, cups = 2, refundCents = 200)
    }

    @Test
    fun `should answer the same cup return when the same returned cups are refunded again after the answer was lost`() {
        // Given
        val stand = givenAStand(cupDepositCents = 100)
        val token = givenAVolunteerIn(stand.id)
        val returnCups = returnCupsLinkOf(stand, token)
        val cupReturnId = UUID.randomUUID()
        follow(returnCups, token, returnedCups(cupReturnId, cups = 2)).andExpect { status { isCreated() } }

        // When
        val replay = follow(returnCups, token, returnedCups(cupReturnId, cups = 2))

        // Then
        replay.isTheCupReturn(cupReturnId, cups = 2, refundCents = 200)
    }

    @Test
    fun `should refuse another number of cups under a cup return id already recorded, with its error code, and keep its 2 cups`() {
        // Given
        val stand = givenAStand(cupDepositCents = 100)
        val token = givenAVolunteerIn(stand.id)
        val returnCups = returnCupsLinkOf(stand, token)
        val cupReturnId = UUID.randomUUID()
        follow(returnCups, token, returnedCups(cupReturnId, cups = 2)).andExpect { status { isCreated() } }

        // When / Then
        follow(returnCups, token, returnedCups(cupReturnId, cups = 3)).andExpectProblem(
            409,
            "Cup return already recorded",
            "Other returned cups were already refunded under this cup return id.",
            "CUP_RETURN_ALREADY_RECORDED",
        )
        // Refunding its 2 cups again still answers the cup return, which a cup return replaced by 3 cups would refuse.
        follow(returnCups, token, returnedCups(cupReturnId, cups = 2)).isTheCupReturn(cupReturnId, cups = 2, refundCents = 200)
    }

    @ParameterizedTest
    @ValueSource(ints = [0, -1])
    fun `should refuse a cup return below 1 cup, with its error code`(cups: Int) {
        // Given
        val stand = givenAStand(cupDepositCents = 100)
        val token = givenAVolunteerIn(stand.id)
        val returnCups = returnCupsLinkOf(stand, token)

        // When / Then
        follow(returnCups, token, returnedCups(UUID.randomUUID(), cups)).isRefusedAsThereAreNoCupsToReturn()
    }

    @Test
    fun `should refuse 0 returned cups at a stand that lends no cups as there are no cups to return`() {
        // Given
        val stand = givenAStand(cupDepositCents = 0)
        val token = givenAVolunteerIn(stand.id)

        // When / Then the number of cups is checked before the stand is read: not STAND_LENDS_NO_CUPS
        returnCupsWithoutItsLink(stand.id, token, returnedCups(UUID.randomUUID(), cups = 0)).isRefusedAsThereAreNoCupsToReturn()
    }

    @Test
    fun `should refuse returned cups at a stand that lends no cups, with its error code`() {
        // Given
        val stand = givenAStand(cupDepositCents = 0)
        val token = givenAVolunteerIn(stand.id)

        // When / Then
        returnCupsWithoutItsLink(stand.id, token, returnedCups(UUID.randomUUID(), cups = 1)).andExpectProblem(
            400,
            "Stand lends no cups",
            "The stand lends no cups.",
            "STAND_LENDS_NO_CUPS",
        )
    }

    @Test
    fun `should refuse to return cups while the event is in preparation, with its error code`() {
        // Given a session signed as the server would sign it: nobody enters the cash register of a stand that is not open
        val stand = givenAStand(cupDepositCents = 100, open = false)
        val token = volunteerTokenFor(stand.id)

        // When / Then
        returnCupsWithoutItsLink(stand.id, token, returnedCups(UUID.randomUUID(), cups = 1)).andExpectProblem(
            409,
            "Event not open",
            "The stand of the event is not open.",
            "EVENT_NOT_OPEN",
        )
    }

    @Test
    fun `should refuse to return cups for an unknown event, with its error code`() {
        returnCupsWithoutItsLink(UNKNOWN_ID, volunteerTokenFor(UNKNOWN_ID), returnedCups(UUID.randomUUID(), cups = 1))
            .andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
    }

    @Test
    fun `should refuse to return cups without a volunteer session`() {
        // Given
        val stand = givenAStand(cupDepositCents = 100)
        val returnCups = returnCupsLinkOf(stand, givenAVolunteerIn(stand.id))

        // When / Then
        follow(returnCups, token = null, body = returnedCups(UUID.randomUUID(), cups = 1)).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to return cups for an organizer session`() {
        // Given
        val stand = givenAStand(cupDepositCents = 100)
        val returnCups = returnCupsLinkOf(stand, givenAVolunteerIn(stand.id))

        // When / Then
        follow(returnCups, logInAsOrganizer(), returnedCups(UUID.randomUUID(), cups = 1)).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to return cups of a stand for the volunteer session of another stand, and leave them to refund`() {
        // Given
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821", cupDepositCents = 100)
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310", cupDepositCents = 100)
        val villageFairToken = givenAVolunteerIn(villageFair.id, "4821")
        val returnCups = returnCupsLinkOf(villageFair, villageFairToken)
        val summerFestivalToken = givenAVolunteerIn(summerFestival.id, "7310")
        val cupReturnId = UUID.randomUUID()

        // When / Then
        follow(returnCups, summerFestivalToken, returnedCups(cupReturnId, cups = 1)).isRefusedForWantOfAVolunteerSession()
        follow(returnCups, villageFairToken, returnedCups(cupReturnId, cups = 1)).isTheCupReturn(cupReturnId, cups = 1, refundCents = 100)
    }

    // Rule: A volunteer session opens no organizer screen

    @Test
    fun `should refuse a volunteer session on the organizer page of its event`() {
        // Given
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)

        // When / Then
        follow(stand.organizerPage, token).andExpect {
            status { isForbidden() }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.title") { value("Organizer access required") }
            jsonPath("$.volunteerAccessCode") { doesNotExist() }
        }
    }

    @Test
    fun `should refuse a volunteer session on the list of the organizer's events`() {
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)

        mockMvc.get("/api/events") { with(bearer(token)) }.andExpect { status { isForbidden() } }
    }

    // Rule: A closed stand lets no volunteer in, and a volunteer still in sells nothing more

    private fun closeTheStandOf(stand: Stand) {
        val organizer = logInAsOrganizer()
        follow(follow(stand.organizerPage, organizer).body().link("closeTheStand"), organizer).andExpect { status { isNoContent() } }
    }

    private fun ResultActionsDsl.isRefusedAsTheStandIsClosed(): ResultActionsDsl =
        andExpectProblem(409, "Stand closed", "The stand of the event is closed.", "STAND_CLOSED")

    @Test
    fun `should refuse the right code once the stand is closed, with its error code`() {
        // Given
        val stand = givenAStand(volunteerAccessCode = "4821")
        closeTheStandOf(stand)

        // When / Then
        enter(stand.id, "4821").isRefusedAsTheStandIsClosed().andExpect { jsonPath("$.token") { doesNotExist() } }
    }

    @Test
    fun `should refuse to show the cash register of a closed stand to a volunteer still in it, with its error code`() {
        // Given
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)
        closeTheStandOf(stand)

        // When / Then
        showTheCashRegister(stand.id, token).isRefusedAsTheStandIsClosed().andExpect {
            jsonPath("$.eventName") { doesNotExist() }
            jsonPath("$.menu") { doesNotExist() }
        }
    }

    @Test
    fun `should refuse to total an order once the stand closed during it, with its error code`() {
        // Given the volunteer read the cash register, then the organizer closes the stand
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)
        val (lemonadeId, crepeId) = stand.menuItemIds
        val takeAnOrder = takeAnOrderLinkOf(stand, token)
        closeTheStandOf(stand)

        // When / Then
        follow(takeAnOrder, token, order(lemonadeId to 2, crepeId to 1)).isRefusedAsTheStandIsClosed()
    }

    @Test
    fun `should refuse an order paid in cash once the stand closed during it, with its error code`() {
        // Given
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)
        val (lemonadeId) = stand.menuItemIds
        val payAnOrderInCash = payAnOrderInCashLinkOf(stand, token, lemonadeId to 2)
        closeTheStandOf(stand)

        // When / Then
        follow(payAnOrderInCash, token, payment(UUID.randomUUID(), lemonadeId to 2)).isRefusedAsTheStandIsClosed()
    }

    @Test
    fun `should refuse an order paid by card once the stand closed during it, with its error code`() {
        // Given
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)
        val (lemonadeId) = stand.menuItemIds
        val payAnOrderByCard = payAnOrderByCardLinkOf(stand, token, lemonadeId to 2)
        closeTheStandOf(stand)

        // When / Then
        follow(payAnOrderByCard, token, payment(UUID.randomUUID(), lemonadeId to 2)).isRefusedAsTheStandIsClosed()
    }

    @Test
    fun `should refuse to cancel a sale once the stand is closed, with its error code`() {
        // Given a volunteer just had an order paid in cash, then the organizer closes the stand
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)
        val cancelASale = cancelASaleLinkOfACashSale(stand, token, UUID.randomUUID())
        closeTheStandOf(stand)

        // When / Then
        follow(cancelASale, token).isRefusedAsTheStandIsClosed()
    }

    @Test
    fun `should refuse to return cups once the stand is closed, with its error code`() {
        // Given a volunteer counts returned cups, then the organizer closes the stand
        val stand = givenAStand(cupDepositCents = 100)
        val token = givenAVolunteerIn(stand.id)
        val returnCups = returnCupsLinkOf(stand, token)
        closeTheStandOf(stand)

        // When / Then
        follow(returnCups, token, returnedCups(UUID.randomUUID(), cups = 2)).isRefusedAsTheStandIsClosed()
    }
}
