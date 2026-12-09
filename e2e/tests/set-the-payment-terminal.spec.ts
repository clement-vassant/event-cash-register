import { Organizer } from '../support/actors/Organizer';
import { Volunteer } from '../support/actors/Volunteer';
import { testWithTheOrganizerLaptop as test } from '../support/browser/organizerLaptop';
import { uniqueName } from '../support/data';
import { and, given, then, when } from '../support/evidence';

/**
 * Set the payment terminal. Rules and examples: docs/use-cases/set-the-payment-terminal.md, and the rule « Card is
 * offered only at a stand that has a payment terminal » of docs/use-cases/pay-an-order.md.
 * The refusals sent anyway (a change once the stand was opened from another tab, a card payment sent to a stand with
 * no payment terminal, an unknown event, a concurrent change) are proven by the use case and integration tests and by
 * the screen tests. A stand with a payment terminal that offers « Espèces » and « Carte » is a journey of
 * pay-an-order.spec.ts. Here, one journey per user-facing behaviour, through the real stack.
 */
test.describe('SetThePaymentTerminal', () => {
  const accessCode = '4821';
  const crepe = 'Crêpe';
  const villageFair = { date: '2027-06-14', cashFloatCents: 15000, volunteerAccessCode: accessCode } as const;

  async function anEventInPreparation(organizer: Organizer, name = uniqueName('Village fair')): Promise<string> {
    await organizer.isLoggedIn();
    return organizer.hasPreparedAnEvent({ name, ...villageFair });
  }

  async function withCrepeOnItsMenu(organizer: Organizer, eventId: string): Promise<void> {
    await organizer.hasAddedAnItemToTheMenu(eventId, { name: crepe, category: 'FOOD', priceCents: 250 });
  }

  test('organizer sees that a new event accepts card payments', async ({ page }) => {
    const organizer = new Organizer(page);
    let eventId = '';

    await given('an event that was just prepared', async () => {
      eventId = await anEventInPreparation(organizer);
    });

    await when('the organizer opens its page', async () => {
      await organizer.opensTheEventPage(eventId);
    });

    await then(page, 'the page shows « Paiement par carte bancaire : accepté », with « Modifier »', async () => {
      await organizer.seesCardPayment('accepté');
      await organizer.canChangeCardPayment();
    });
  });

  test('organizer declares that the stand has no payment terminal, then that it has one again', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('an event in preparation whose stand has a payment terminal, open on its page', async () => {
      const eventId = await anEventInPreparation(organizer);
      await organizer.opensTheEventPage(eventId);
      await organizer.seesCardPayment('accepté');
    });

    await when('the organizer chooses « Non accepté », then cancels', async () => {
      await organizer.startsDeclaringNoPaymentTerminalButCancels();
    });

    await then(page, 'the page still shows « Paiement par carte bancaire : accepté »', async () => {
      await organizer.seesCardPayment('accepté');
      await organizer.canChangeCardPayment();
    });

    await when('they declare that the stand has no payment terminal', async () => {
      await organizer.declaresThatTheStandHasNoPaymentTerminal();
    });

    await then(page, 'they read « Paiement par carte bancaire enregistré. » and « Paiement par carte bancaire : non accepté »', async () => {
      await organizer.seesCardPaymentConfirmed();
      await organizer.seesCardPayment('non accepté');
    });

    await and(page, 'it is stored: the page shows « non accepté » once reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesCardPayment('non accepté');
    });

    await when('they declare that the stand has a payment terminal again', async () => {
      await organizer.declaresThatTheStandHasAPaymentTerminal();
    });

    await then(page, 'the page shows « Paiement par carte bancaire : accepté »', async () => {
      await organizer.seesCardPayment('accepté');
    });

    await and(page, 'it is still « accepté » once the page is reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesCardPayment('accepté');
    });
  });

  test('organizer can no longer change card payments once the stand is open', async ({ page }) => {
    const organizer = new Organizer(page);

    await given(`an event in preparation with « ${crepe} » on its menu, whose stand has a payment terminal, open on its page`, async () => {
      const eventId = await anEventInPreparation(organizer);
      await withCrepeOnItsMenu(organizer, eventId);
      await organizer.opensTheEventPage(eventId);
      await organizer.seesCardPayment('accepté');
      await organizer.canChangeCardPayment();
    });

    await when('the organizer clicks « Ouvrir la buvette »', async () => {
      await organizer.asksToOpenTheStand();
    });

    await then(page, 'they are warned « Les prix, la consigne et le paiement par carte bancaire ne pourront plus être modifiés. »', async () => {
      await organizer.isWarnedBeforeOpeningTheStand(
        'Les prix, la consigne et le paiement par carte bancaire ne pourront plus être modifiés.',
      );
    });

    await when('they confirm with « Ouvrir »', async () => {
      await organizer.confirmsOpeningTheStand();
    });

    await then(page, 'the page still shows « Paiement par carte bancaire : accepté », with no « Modifier »', async () => {
      await organizer.seesTheEventStatus('Ouverte');
      await organizer.seesCardPayment('accepté');
      await organizer.cannotChangeCardPayment();
    });

    await and(page, 'it is the same once the page is reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesCardPayment('accepté');
      await organizer.cannotChangeCardPayment();
    });
  });

  test('volunteer at a stand with no payment terminal is offered cash only, and has the order paid in cash @volunteer', async ({
    page,
    organizerPage,
  }) => {
    const organizer = new Organizer(organizerPage);
    const volunteer = new Volunteer(page);
    const eventName = uniqueName('Petanque tournament');
    let cashRegisterLink = '';

    await given(`the organizer, on their laptop, is on the page of « Petanque tournament », in preparation with « ${crepe} » at 2,50 €`, async () => {
      const eventId = await anEventInPreparation(organizer, eventName);
      await withCrepeOnItsMenu(organizer, eventId);
      await organizer.opensTheEventPage(eventId);
      await organizer.seesCardPayment('accepté');
    });

    await when('the organizer declares that the stand has no payment terminal, then opens the stand', async () => {
      await organizer.declaresThatTheStandHasNoPaymentTerminal();
      await organizer.opensTheStand();
      cashRegisterLink = await organizer.readsTheSharedCashRegisterLink();
    });

    await then(organizerPage, 'their page shows « Paiement par carte bancaire : non accepté », with no « Modifier »', async () => {
      await organizer.seesTheEventStatus('Ouverte');
      await organizer.seesCardPayment('non accepté');
      await organizer.cannotChangeCardPayment();
    });

    await when(`a volunteer enters its cash register on their phone and adds « ${crepe} » to the order`, async () => {
      await volunteer.hasEnteredTheCashRegister(cashRegisterLink, accessCode, eventName);
      await volunteer.addsToTheOrder(crepe);
      await volunteer.readsTheTotal('2,50 €');
    });

    await then(page, 'the order is offered « Espèces » only, no « Carte »', async () => {
      await volunteer.isOfferedCashOnly();
    });

    await when('the volunteer has the order paid in cash', async () => {
      await volunteer.hasTheOrderPaidInCash();
    });

    await then(page, 'they read « Vente enregistrée » and « Commande vide »', async () => {
      await volunteer.readsThatTheSaleIsRecorded();
      await volunteer.seesAnEmptyOrder();
    });

    await and(page, 'a sale of 2,50 € paid in cash is recorded for « Petanque tournament »', async () => {
      await volunteer.hasRecordedASale({ totalCents: 250, paymentMethod: 'CASH' });
    });
  });
});
