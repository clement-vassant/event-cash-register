package com.massbath.eventcashregister.domain.organization

import java.util.UUID

object OrganizationFixtures {
    /** The organization of the organizer running the use case. */
    val ourOrganization = OrganizationId(UUID.fromString("5b0f6c1e-8f3a-4d2b-9c71-2e4a6d8b1f03"))

    /** Another tenant of the application, whose events the organizer must never see nor change. */
    val anotherOrganization = OrganizationId(UUID.fromString("c7d2e9a4-1b6f-4e83-a5d0-93f8b2c4e617"))

    /** A fresh organization, so that a test against a shared database only sees its own events. */
    fun aNewOrganization() = OrganizationId(UUID.randomUUID())
}
