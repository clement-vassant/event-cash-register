package com.massbath.eventcashregister.infrastructure.api

import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import java.time.Instant
import java.util.UUID

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"

class SalesIntegrationTest : IntegrationTest() {
    private val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""
    private val crepe = """{"name": "Crêpe", "category": "FOOD", "priceCents": 250}"""

    private data class Stand(
        val id: String,
        val lemonadeId: String,
        val crepeId: String,
        // The organizer page of the event.
        val page: Link,
    )

    /** Prepares the village fair with a lemonade then a crêpe and a cup deposit of 1.00, then opens its stand. */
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

    /** Has the order paid as [relation] (payAnOrderInCash or payAnOrderByCard) under [saleId]. */
    private fun sell(
        stand: Stand,
        volunteer: String,
        relation: String,
        saleId: UUID,
        vararg quantities: Pair<String, Int>,
        cups: Int = 0,
    ): ResultActionsDsl {
        val items = quantities.joinToString { (id, quantity) -> "\"$id\": $quantity" }
        val takeAnOrder = mockMvc.get("/api/cash-registers/${stand.id}") { with(bearer(volunteer)) }.body().link("takeAnOrder")
        val pay = follow(takeAnOrder, volunteer, """{"quantities": {$items}, "cups": $cups}""").body().link(relation)
        return follow(pay, volunteer, """{"saleId": "$saleId", "quantities": {$items}, "cups": $cups}""")
            .andExpect { status { isCreated() } }
    }

    private fun listTheSalesLinkOf(
        stand: Stand,
        organizer: String,
    ): Link = follow(stand.page, organizer).body().link("listTheSales")

    // An event in preparation or unknown gives no link to follow: these refusals are reached by building the URL.
    private fun listTheSalesOf(
        eventId: String,
        token: String? = null,
    ): ResultActionsDsl = mockMvc.get("/api/events/$eventId/sales") { token?.let { with(bearer(it)) } }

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
    fun `should list the sales of an open event by following its link, the most recent first, a cancelled sale with its time`() {
        // Given a sale paid in cash with cups at 13:42, cancelled at 13:44, then a sale paid by card at 13:50
        val organizer = logInAsOrganizer()
        val stand = givenTheVillageFairOpen(organizer)
        val volunteer = aVolunteerIn(stand)
        val cancelledSaleId = UUID.randomUUID()
        val paidSaleId = UUID.randomUUID()
        clock.setTo(Instant.parse("2027-06-13T13:42:00Z"))
        val cancelASale =
            sell(stand, volunteer, "payAnOrderInCash", cancelledSaleId, stand.lemonadeId to 2, stand.crepeId to 1, cups = 2)
                .body()
                .link("cancelASale")
        clock.setTo(Instant.parse("2027-06-13T13:44:00Z"))
        follow(cancelASale, volunteer).andExpect { status { isOk() } }
        clock.setTo(Instant.parse("2027-06-13T13:50:00Z"))
        sell(stand, volunteer, "payAnOrderByCard", paidSaleId, stand.crepeId to 1)

        // When / Then
        follow(listTheSalesLinkOf(stand, organizer), organizer).andExpect {
            status { isOk() }
            content {
                json(
                    """
                    {
                      "sales": [
                        {
                          "id": "$paidSaleId",
                          "paidAt": "2027-06-13T13:50:00Z",
                          "paymentMethod": "CARD",
                          "totalCents": 250,
                          "lines": [ { "name": "Crêpe", "quantity": 1 } ],
                          "cups": 0,
                          "_links": {
                            "cancelASaleAfterwards": { "href": "/api/events/${stand.id}/sales/$paidSaleId/cancellation", "method": "PUT" }
                          }
                        },
                        {
                          "id": "$cancelledSaleId",
                          "paidAt": "2027-06-13T13:42:00Z",
                          "paymentMethod": "CASH",
                          "totalCents": 850,
                          "lines": [ { "name": "Lemonade 25 cl", "quantity": 2 }, { "name": "Crêpe", "quantity": 1 } ],
                          "cups": 2,
                          "cancelledAt": "2027-06-13T13:44:00Z",
                          "_links": {}
                        }
                      ],
                      "_links": {
                        "self": { "href": "/api/events/${stand.id}/sales", "method": "GET" }
                      }
                    }
                    """,
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    @Test
    fun `should list the sales once the stand is closed`() {
        // Given
        val organizer = logInAsOrganizer()
        val stand = givenTheVillageFairOpen(organizer)
        val saleId = UUID.randomUUID()
        sell(stand, aVolunteerIn(stand), "payAnOrderInCash", saleId, stand.lemonadeId to 2)
        follow(follow(stand.page, organizer).body().link("closeTheStand"), organizer).andExpect { status { isNoContent() } }

        // When / Then
        follow(listTheSalesLinkOf(stand, organizer), organizer).andExpect {
            status { isOk() }
            jsonPath("$.sales[0].id") { value(saleId.toString()) }
        }
    }

    @Test
    fun `should refuse to list the sales of an event in preparation with its error code`() {
        val organizer = logInAsOrganizer()
        val stand = givenTheVillageFairOpen(organizer, open = false)

        listTheSalesOf(stand.id, organizer)
            .andExpectProblem(409, "Event not open", "The stand of the event is not open.", "EVENT_NOT_OPEN")
    }

    @Test
    fun `should refuse to list the sales of an unknown event with its error code`() {
        listTheSalesOf(UNKNOWN_ID, logInAsOrganizer())
            .andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
    }

    @Test
    fun `should refuse to list the sales without an organizer session`() {
        listTheSalesOf(UNKNOWN_ID).andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `should refuse to list the sales to a volunteer session of the event`() {
        // Given
        val stand = givenTheVillageFairOpen(logInAsOrganizer())

        // When / Then
        listTheSalesOf(stand.id, aVolunteerIn(stand)).andExpect {
            status { isForbidden() }
            jsonPath("$.sales") { doesNotExist() }
        }
    }

    @Test
    fun `should refuse to list the sales of an event of another association as an unknown event`() {
        // Given the link to the sales of an event of another association
        val theirOrganizer = logInAsAnotherAssociation()
        val theirStand = givenTheVillageFairOpen(theirOrganizer)
        val sales = listTheSalesLinkOf(theirStand, theirOrganizer)

        // When / Then
        follow(sales, logInAsOrganizer())
            .andExpectProblem(404, "Event not found", "No event has the id ${theirStand.id}.", "EVENT_NOT_FOUND")
    }

    // PUT /api/events/{eventId}/sales/{saleId}/cancellation, followed from the link cancelASaleAfterwards of a listed sale

    /** Sells 2 lemonades in cash under a new sale id, then returns the link to cancel it, read in the list of the sales. */
    private fun cancelASaleAfterwardsLinkOf(
        stand: Stand,
        organizer: String,
        saleId: UUID = UUID.randomUUID(),
    ): Link {
        sell(stand, aVolunteerIn(stand), "payAnOrderInCash", saleId, stand.lemonadeId to 2)
        return follow(listTheSalesLinkOf(stand, organizer), organizer)
            .body()
            .get("sales")
            .get(0)
            .link("cancelASaleAfterwards")
    }

    @Test
    fun `should cancel a sale afterwards by following its link, and list it cancelled at the time of the server`() {
        // Given
        val organizer = logInAsOrganizer()
        val stand = givenTheVillageFairOpen(organizer)
        val saleId = UUID.randomUUID()
        val cancel = cancelASaleAfterwardsLinkOf(stand, organizer, saleId)
        clock.setTo(Instant.parse("2027-06-13T20:30:00Z"))

        // When
        follow(cancel, organizer).andExpect { status { isNoContent() } }

        // Then
        follow(listTheSalesLinkOf(stand, organizer), organizer).andExpect {
            jsonPath("$.sales[0].id") { value(saleId.toString()) }
            jsonPath("$.sales[0].cancelledAt") { value("2027-06-13T20:30:00Z") }
            jsonPath("$.sales[0]._links.cancelASaleAfterwards") { doesNotExist() }
        }
    }

    @Test
    fun `should cancel a sale afterwards once the stand is closed`() {
        // Given
        val organizer = logInAsOrganizer()
        val stand = givenTheVillageFairOpen(organizer)
        val cancel = cancelASaleAfterwardsLinkOf(stand, organizer)
        follow(follow(stand.page, organizer).body().link("closeTheStand"), organizer).andExpect { status { isNoContent() } }

        // When / Then
        follow(cancel, organizer).andExpect { status { isNoContent() } }
    }

    @Test
    fun `should refuse to cancel afterwards a sale already cancelled, with its error code`() {
        // Given
        val organizer = logInAsOrganizer()
        val stand = givenTheVillageFairOpen(organizer)
        val cancel = cancelASaleAfterwardsLinkOf(stand, organizer)
        follow(cancel, organizer).andExpect { status { isNoContent() } }

        // When / Then
        follow(cancel, organizer)
            .andExpectProblem(409, "Sale already cancelled", "This sale is already cancelled.", "SALE_ALREADY_CANCELLED")
    }

    // A sale that does not exist gives no link to follow: this refusal is reached by building the URL.
    @Test
    fun `should refuse to cancel afterwards a sale that was never recorded, with its error code`() {
        // Given
        val organizer = logInAsOrganizer()
        val stand = givenTheVillageFairOpen(organizer)

        // When / Then
        mockMvc
            .put("/api/events/${stand.id}/sales/$UNKNOWN_ID/cancellation") { with(bearer(organizer)) }
            .andExpectProblem(404, "Sale not found", "This sale does not exist.", "SALE_NOT_FOUND")
    }

    @Test
    fun `should refuse to cancel a sale afterwards to a volunteer session of the event, and leave it not cancelled`() {
        // Given
        val organizer = logInAsOrganizer()
        val stand = givenTheVillageFairOpen(organizer)
        val cancel = cancelASaleAfterwardsLinkOf(stand, organizer)

        // When / Then
        follow(cancel, aVolunteerIn(stand)).andExpect { status { isForbidden() } }
        follow(listTheSalesLinkOf(stand, organizer), organizer).andExpect {
            jsonPath("$.sales[0].cancelledAt") { doesNotExist() }
        }
    }
}
