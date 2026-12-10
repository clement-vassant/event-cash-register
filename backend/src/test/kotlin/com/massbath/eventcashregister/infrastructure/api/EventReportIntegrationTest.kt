package com.massbath.eventcashregister.infrastructure.api

import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import java.util.UUID

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"

class EventReportIntegrationTest : IntegrationTest() {
    private val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""
    private val crepe = """{"name": "Crêpe", "category": "FOOD", "priceCents": 250}"""

    private data class Stand(
        val id: String,
        val lemonadeId: String,
        val crepeId: String,
        // The organizer page of the event.
        val page: Link,
    )

    /** Prepares the village fair with a lemonade then a crêpe, a cup deposit of 1.00 and a cash float of 50.00, then opens its stand. */
    private fun givenTheVillageFairOpen(
        organizer: String,
        open: Boolean = true,
    ): Stand {
        val event =
            mockMvc
                .post("/api/events") {
                    with(bearer(organizer))
                    contentType = MediaType.APPLICATION_JSON
                    content = """{"name": "Village fair", "date": "2027-06-13", "cashFloatCents": 5000, "volunteerAccessCode": "4821"}"""
                }.andExpect { status { isCreated() } }
                .body()
                .link("self")
        listOf(lemonade, crepe).forEach { item ->
            follow(follow(event, organizer).body().link("addAMenuItem"), organizer, item).andExpect { status { isCreated() } }
        }
        follow(follow(event, organizer).body().link("startLendingCups"), organizer).andExpect { status { isNoContent() } }
        if (open) follow(follow(event, organizer).body().link("openTheStand"), organizer).andExpect { status { isNoContent() } }
        val page = follow(event, organizer).body()
        val (lemonadeId, crepeId) = page.get("menu").toList().map { it.get("id").asString() }
        return Stand(page.get("id").asString(), lemonadeId, crepeId, event)
    }

    /** Returns the session token of a volunteer who entered the cash register of [stand] with its code. */
    private fun aVolunteerIn(stand: Stand): String =
        mockMvc
            .post("/api/cash-registers/${stand.id}/session") {
                header("X-Device-Id", UUID.randomUUID())
                contentType = MediaType.APPLICATION_JSON
                content = """{"accessCode": "4821"}"""
            }.andExpect { status { isOk() } }
            .body()
            .get("token")
            .asString()

    /** Has the order paid as [relation] (payAnOrderInCash or payAnOrderByCard) and returns the recorded sale. */
    private fun sell(
        stand: Stand,
        volunteer: String,
        relation: String,
        vararg quantities: Pair<String, Int>,
        cups: Int = 0,
    ): ResultActionsDsl {
        val items = quantities.joinToString { (id, quantity) -> "\"$id\": $quantity" }
        val takeAnOrder = mockMvc.get("/api/cash-registers/${stand.id}") { with(bearer(volunteer)) }.body().link("takeAnOrder")
        val pay = follow(takeAnOrder, volunteer, """{"quantities": {$items}, "cups": $cups}""").body().link(relation)
        return follow(pay, volunteer, """{"saleId": "${UUID.randomUUID()}", "quantities": {$items}, "cups": $cups}""")
            .andExpect { status { isCreated() } }
    }

    /** Refunds [cups] returned cups at the cash register of [stand], by following its returnCups link. */
    private fun returnCups(
        stand: Stand,
        volunteer: String,
        cups: Int,
    ) {
        val returnCups = mockMvc.get("/api/cash-registers/${stand.id}") { with(bearer(volunteer)) }.body().link("returnCups")
        follow(returnCups, volunteer, """{"cupReturnId": "${UUID.randomUUID()}", "cups": $cups}""")
            .andExpect { status { isCreated() } }
    }

    private fun showTheEventReportLinkOf(
        stand: Stand,
        organizer: String,
    ): Link = follow(stand.page, organizer).body().link("showTheEventReport")

    // An event in preparation or unknown gives no link to follow: these refusals are reached by building the URL.
    private fun showTheReportOf(
        eventId: String,
        token: String? = null,
    ): ResultActionsDsl = mockMvc.get("/api/events/$eventId/report") { token?.let { with(bearer(it)) } }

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

    @Test
    fun `should show the provisional report of an open event by following its link, in cents, cup returns and cancelled sales apart`() {
        // Given a sale paid in cash, a sale paid by card, a cancelled sale and a cup returned
        val organizer = logInAsOrganizer()
        val stand = givenTheVillageFairOpen(organizer)
        val volunteer = aVolunteerIn(stand)
        sell(stand, volunteer, "payAnOrderInCash", stand.lemonadeId to 2, stand.crepeId to 1, cups = 2)
        sell(stand, volunteer, "payAnOrderByCard", stand.crepeId to 1)
        val cancelASale = sell(stand, volunteer, "payAnOrderInCash", stand.lemonadeId to 1).body().link("cancelASale")
        follow(cancelASale, volunteer).andExpect { status { isOk() } }
        returnCups(stand, volunteer, cups = 1)

        // When / Then
        follow(showTheEventReportLinkOf(stand, organizer), organizer).andExpect {
            status { isOk() }
            content {
                json(
                    """
                    {
                      "provisional": true,
                      "salesCount": 2,
                      "totalPaidCents": 1100,
                      "paidInCashCents": 850,
                      "paidByCardCents": 250,
                      "expectedCashCents": 5750,
                      "lines": [
                        { "name": "Lemonade 25 cl", "quantitySold": 2, "amountCents": 400 },
                        { "name": "Crêpe", "quantitySold": 2, "amountCents": 500 }
                      ],
                      "itemsTotalCents": 900,
                      "lendsCups": true,
                      "cupsLent": 2,
                      "cupDepositsPaidCents": 200,
                      "cupsReturned": 1,
                      "cupDepositsRefundedCents": 100,
                      "cupsNotReturned": 1,
                      "cancelledSalesCount": 1,
                      "cancelledSalesTotalCents": 200,
                      "_links": {
                        "self": { "href": "/api/events/${stand.id}/report", "method": "GET" }
                      }
                    }
                    """,
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    @Test
    fun `should show the final report once the stand is closed`() {
        // Given
        val organizer = logInAsOrganizer()
        val stand = givenTheVillageFairOpen(organizer)
        sell(stand, aVolunteerIn(stand), "payAnOrderInCash", stand.lemonadeId to 2)
        follow(follow(stand.page, organizer).body().link("closeTheStand"), organizer).andExpect { status { isNoContent() } }

        // When / Then
        follow(showTheEventReportLinkOf(stand, organizer), organizer).andExpect {
            status { isOk() }
            jsonPath("$.provisional") { value(false) }
            jsonPath("$.totalPaidCents") { value(400) }
        }
    }

    @Test
    fun `should refuse the report of an event in preparation with its error code`() {
        val organizer = logInAsOrganizer()
        val stand = givenTheVillageFairOpen(organizer, open = false)

        showTheReportOf(stand.id, organizer)
            .andExpectProblem(409, "Event not open", "The stand of the event is not open.", "EVENT_NOT_OPEN")
    }

    @Test
    fun `should refuse the report of an unknown event with its error code`() {
        showTheReportOf(UNKNOWN_ID, logInAsOrganizer())
            .andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
    }

    @Test
    fun `should refuse the report without an organizer session`() {
        showTheReportOf(UNKNOWN_ID).andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `should refuse the report to a volunteer session of the event`() {
        // Given
        val stand = givenTheVillageFairOpen(logInAsOrganizer())

        // When / Then
        showTheReportOf(stand.id, aVolunteerIn(stand)).andExpect {
            status { isForbidden() }
            jsonPath("$.totalPaidCents") { doesNotExist() }
        }
    }

    @Test
    fun `should refuse the report of an event of another association as an unknown event`() {
        // Given the link to the report of an event of another association
        val theirOrganizer = logInAsAnotherAssociation()
        val theirStand = givenTheVillageFairOpen(theirOrganizer)
        val report = showTheEventReportLinkOf(theirStand, theirOrganizer)

        // When / Then
        follow(report, logInAsOrganizer())
            .andExpectProblem(404, "Event not found", "No event has the id ${theirStand.id}.", "EVENT_NOT_FOUND")
    }
}
