package com.massbath.eventcashregister.infrastructure.security

import com.github.benmanes.caffeine.cache.Cache
import com.github.benmanes.caffeine.cache.Caffeine
import io.github.bucket4j.Bucket
import io.github.bucket4j.TimeMeter
import java.time.Clock
import java.time.Duration
import java.util.UUID

/**
 * Makes guessing a volunteer access code take too long to be worth it: 5 wrong codes a minute for a phone on an event,
 * and 30 a minute for an event whatever the phones, as a phone is only an id its browser draws and may draw again.
 * The tries of a minute come back all at once, a minute after the first wrong code of that minute.
 *
 * Kept in memory: a restart forgets the wrong codes, which only lets a phone try again a little sooner.
 */
class WrongAccessCodeLimit(
    private val clock: Clock,
) {
    private data class Counted(
        val eventId: UUID,
        val deviceId: UUID?,
    )

    // A bucket left alone for longer than a minute is full again, so forgetting it changes nothing.
    private val buckets: Cache<Counted, Bucket> =
        Caffeine
            .newBuilder()
            .expireAfterAccess(FORGOTTEN_AFTER)
            .maximumSize(MAX_BUCKETS)
            .build()

    private val time =
        object : TimeMeter {
            override fun currentTimeNanos(): Long = clock.millis() * NANOS_PER_MILLI

            override fun isWallClockBased(): Boolean = true
        }

    // Only reads: a bucket starts with the first wrong code counted, and so does its minute.
    fun isReached(
        eventId: UUID,
        deviceId: UUID,
    ): Boolean =
        listOf(Counted(eventId, deviceId), Counted(eventId, null))
            .mapNotNull { buckets.getIfPresent(it) }
            .any { it.availableTokens == 0L }

    fun countAWrongCode(
        eventId: UUID,
        deviceId: UUID,
    ) {
        bucketOf(Counted(eventId, deviceId), MAX_WRONG_CODES_PER_DEVICE).tryConsume(1)
        bucketOf(Counted(eventId, null), MAX_WRONG_CODES_PER_EVENT).tryConsume(1)
    }

    private fun bucketOf(
        counted: Counted,
        wrongCodesAMinute: Long,
    ): Bucket =
        buckets.get(counted) {
            Bucket
                .builder()
                .withCustomTimePrecision(time)
                .addLimit { it.capacity(wrongCodesAMinute).refillIntervally(wrongCodesAMinute, WINDOW) }
                .build()
        }

    private companion object {
        val WINDOW: Duration = Duration.ofMinutes(1)
        val FORGOTTEN_AFTER: Duration = Duration.ofMinutes(2)
        const val MAX_WRONG_CODES_PER_DEVICE = 5L
        const val MAX_WRONG_CODES_PER_EVENT = 30L
        const val MAX_BUCKETS = 100_000L
        const val NANOS_PER_MILLI = 1_000_000L
    }
}
