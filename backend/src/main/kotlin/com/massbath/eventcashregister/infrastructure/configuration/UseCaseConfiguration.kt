package com.massbath.eventcashregister.infrastructure.configuration

import com.massbath.eventcashregister.application.checkout.CancelASale
import com.massbath.eventcashregister.application.checkout.EnterTheCashRegister
import com.massbath.eventcashregister.application.checkout.PayAnOrderByCard
import com.massbath.eventcashregister.application.checkout.PayAnOrderInCash
import com.massbath.eventcashregister.application.checkout.ReturnCups
import com.massbath.eventcashregister.application.checkout.ShowTheCashRegister
import com.massbath.eventcashregister.application.checkout.TakeAnOrder
import com.massbath.eventcashregister.application.checkout.VolunteerSessions
import com.massbath.eventcashregister.application.preparation.AddAMenuItem
import com.massbath.eventcashregister.application.preparation.CancelASaleAfterwards
import com.massbath.eventcashregister.application.preparation.CloseTheStand
import com.massbath.eventcashregister.application.preparation.CopyAStandSetup
import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.application.preparation.ListMyEvents
import com.massbath.eventcashregister.application.preparation.ListTheSales
import com.massbath.eventcashregister.application.preparation.OpenTheStand
import com.massbath.eventcashregister.application.preparation.PrepareAnEvent
import com.massbath.eventcashregister.application.preparation.RemoveAMenuItem
import com.massbath.eventcashregister.application.preparation.ReviseAMenuItem
import com.massbath.eventcashregister.application.preparation.SetTheCupDeposit
import com.massbath.eventcashregister.application.preparation.SetThePaymentTerminal
import com.massbath.eventcashregister.application.preparation.ShowAnEvent
import com.massbath.eventcashregister.application.preparation.ShowTheEventReport
import com.massbath.eventcashregister.application.preparation.StartLendingCups
import com.massbath.eventcashregister.application.preparation.StopLendingCups
import com.massbath.eventcashregister.domain.cupreturn.CupReturnRepository
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.sale.SaleRepository
import com.massbath.eventcashregister.domain.stand.StandRepository
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import java.time.Clock

@Configuration
class UseCaseConfiguration {
    @Bean
    fun prepareAnEvent(events: EventRepository) = PrepareAnEvent(events)

    @Bean
    fun listMyEvents(
        queries: EventQueryService,
        clock: Clock,
    ) = ListMyEvents(queries, clock)

    @Bean
    fun showAnEvent(
        events: EventRepository,
        queries: EventQueryService,
        clock: Clock,
    ) = ShowAnEvent(events, queries, clock)

    @Bean
    fun copyAStandSetup(events: EventRepository) = CopyAStandSetup(events)

    @Bean
    fun addAMenuItem(events: EventRepository) = AddAMenuItem(events)

    @Bean
    fun reviseAMenuItem(events: EventRepository) = ReviseAMenuItem(events)

    @Bean
    fun removeAMenuItem(events: EventRepository) = RemoveAMenuItem(events)

    @Bean
    fun startLendingCups(events: EventRepository) = StartLendingCups(events)

    @Bean
    fun stopLendingCups(events: EventRepository) = StopLendingCups(events)

    @Bean
    fun setTheCupDeposit(events: EventRepository) = SetTheCupDeposit(events)

    @Bean
    fun setThePaymentTerminal(events: EventRepository) = SetThePaymentTerminal(events)

    @Bean
    fun openTheStand(events: EventRepository) = OpenTheStand(events)

    @Bean
    fun enterTheCashRegister(
        stands: StandRepository,
        sessions: VolunteerSessions,
    ) = EnterTheCashRegister(stands, sessions)

    @Bean
    fun showTheCashRegister(stands: StandRepository) = ShowTheCashRegister(stands)

    @Bean
    fun takeAnOrder(stands: StandRepository) = TakeAnOrder(stands)

    @Bean
    fun payAnOrderInCash(
        stands: StandRepository,
        sales: SaleRepository,
        clock: Clock,
    ) = PayAnOrderInCash(stands, sales, clock)

    @Bean
    fun payAnOrderByCard(
        stands: StandRepository,
        sales: SaleRepository,
        clock: Clock,
    ) = PayAnOrderByCard(stands, sales, clock)

    @Bean
    fun cancelASale(
        stands: StandRepository,
        sales: SaleRepository,
        clock: Clock,
    ) = CancelASale(stands, sales, clock)

    @Bean
    fun closeTheStand(
        events: EventRepository,
        clock: Clock,
    ) = CloseTheStand(events, clock)

    @Bean
    fun showTheEventReport(
        events: EventRepository,
        sales: SaleRepository,
        cupReturns: CupReturnRepository,
    ) = ShowTheEventReport(events, sales, cupReturns)

    @Bean
    fun listTheSales(
        events: EventRepository,
        sales: SaleRepository,
    ) = ListTheSales(events, sales)

    @Bean
    fun cancelASaleAfterwards(
        events: EventRepository,
        sales: SaleRepository,
        clock: Clock,
    ) = CancelASaleAfterwards(events, sales, clock)

    @Bean
    fun returnCups(
        stands: StandRepository,
        cupReturns: CupReturnRepository,
        clock: Clock,
    ) = ReturnCups(stands, cupReturns, clock)
}
