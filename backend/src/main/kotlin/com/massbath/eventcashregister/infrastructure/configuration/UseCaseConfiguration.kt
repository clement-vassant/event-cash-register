package com.massbath.eventcashregister.infrastructure.configuration

import com.massbath.eventcashregister.application.preparation.AddAMenuItem
import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.application.preparation.MarkAMenuItemSoldOut
import com.massbath.eventcashregister.application.preparation.PrepareAnEvent
import com.massbath.eventcashregister.application.preparation.PutAMenuItemBackOnSale
import com.massbath.eventcashregister.application.preparation.RemoveAMenuItem
import com.massbath.eventcashregister.application.preparation.ReviseAMenuItem
import com.massbath.eventcashregister.application.preparation.ShowAnEvent
import com.massbath.eventcashregister.domain.event.EventRepository
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration

// Use cases stay free of Spring: they are declared as beans here rather than annotated.
@Configuration
class UseCaseConfiguration {
    @Bean
    fun prepareAnEvent(events: EventRepository) = PrepareAnEvent(events)

    @Bean
    fun showAnEvent(queries: EventQueryService) = ShowAnEvent(queries)

    @Bean
    fun addAMenuItem(events: EventRepository) = AddAMenuItem(events)

    @Bean
    fun reviseAMenuItem(events: EventRepository) = ReviseAMenuItem(events)

    @Bean
    fun removeAMenuItem(events: EventRepository) = RemoveAMenuItem(events)

    @Bean
    fun markAMenuItemSoldOut(events: EventRepository) = MarkAMenuItemSoldOut(events)

    @Bean
    fun putAMenuItemBackOnSale(events: EventRepository) = PutAMenuItemBackOnSale(events)
}
