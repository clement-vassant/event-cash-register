package com.massbath.eventcashregister.testing

import com.massbath.eventcashregister.domain.cupreturn.CupReturn
import com.massbath.eventcashregister.domain.cupreturn.CupReturnId
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryCupReturnRepository
import org.assertj.core.api.AbstractAssert
import java.time.Instant

fun assertThat(cupReturns: InMemoryCupReturnRepository): CupReturnsAssert = CupReturnsAssert(cupReturns.all())

/** The cup returns recorded, as a repository test reads them back. */
fun assertThat(cupReturns: List<CupReturn>): CupReturnsAssert = CupReturnsAssert(cupReturns)

/** What a repository finds under a cup return id: the cup return, or none. */
fun assertThatFound(cupReturn: CupReturn?): FoundCupReturnAssert = FoundCupReturnAssert(cupReturn)

class FoundCupReturnAssert(
    cupReturn: CupReturn?,
) : AbstractAssert<FoundCupReturnAssert, CupReturn?>(cupReturn, FoundCupReturnAssert::class.java) {
    fun isNoCupReturn(): FoundCupReturnAssert {
        if (actual != null) failWithMessage("Expected no cup return to be found but found %s", actual)
        return this
    }

    fun isTheCupReturn(id: CupReturnId): CupReturnAssert {
        val found = actual
        if (found == null || found.id != id) throw failure("Expected the cup return %s to be found but found %s", id.value, found)
        return CupReturnAssert(found)
    }
}

class CupReturnsAssert(
    cupReturns: List<CupReturn>,
) : AbstractAssert<CupReturnsAssert, List<CupReturn>>(cupReturns, CupReturnsAssert::class.java) {
    fun hasNoCupReturn(): CupReturnsAssert {
        if (actual.isNotEmpty()) failWithMessage("Expected no cup return to be recorded but found %s", actual)
        return this
    }

    /** [id] is the one and only cup return recorded. */
    fun hasOnlyCupReturn(id: CupReturnId): CupReturnAssert {
        if (actual.map { it.id } != listOf(id)) {
            failWithMessage("Expected the cup return %s to be the only cup return recorded but found %s", id.value, actual)
        }
        return CupReturnAssert(actual.single())
    }

    fun hasCupReturn(id: CupReturnId): CupReturnAssert {
        val cupReturn =
            actual.find { it.id == id }
                ?: failWithActualExpectedAndMessage(
                    actual.map { it.id.value },
                    id.value,
                    "Expected a cup return %s to be recorded but found %s",
                    id.value,
                    actual,
                )
        return CupReturnAssert(cupReturn as CupReturn)
    }

    /** One cup return recorded per number of cups, whatever the order they were recorded in. */
    fun hasCupReturnsOfCups(vararg cups: Int): CupReturnsAssert {
        val actualCups = actual.map { it.cups.value }.sorted()
        val expectedCups = cups.sorted()
        if (actualCups != expectedCups) {
            failWithActualExpectedAndMessage(
                actualCups,
                expectedCups,
                "Expected cup returns of %s cups to be recorded but found cup returns of %s cups",
                expectedCups,
                actualCups,
            )
        }
        return this
    }
}

class CupReturnAssert(
    cupReturn: CupReturn,
) : AbstractAssert<CupReturnAssert, CupReturn>(cupReturn, CupReturnAssert::class.java) {
    fun ofEvent(id: EventId): CupReturnAssert = check("event", actual.eventId, id)

    fun ofCups(count: Int): CupReturnAssert = check("number of cups", actual.cups.value, count)

    /** The cup deposit refunded for each cup. */
    fun atCupDepositOfCents(cents: Long): CupReturnAssert = check("cup deposit", actual.cupDeposit.amount.cents, cents)

    /** What the volunteer gives back: the cup deposit of each returned cup. */
    fun refundingCents(cents: Long): CupReturnAssert = check("refund", actual.refund.cents, cents)

    fun recordedAt(instant: Instant): CupReturnAssert = check("time recorded at", actual.returnedAt, instant)

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): CupReturnAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the %s of the cup return %s to be <%s> but was <%s>",
                property,
                actual.id.value,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}
