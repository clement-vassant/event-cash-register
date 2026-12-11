import { Organizer } from '../support/actors/Organizer';
import { uniqueName } from '../support/data';
import { and, given, test, then, when } from '../support/evidence';

/**
 * Copy a stand setup. Rules and examples: docs/use-cases/copy-a-stand-setup.md.
 * The refusals (a menu no longer empty, a stand opened meanwhile, a menu copied from emptied meanwhile, an event of
 * another association), the order of the events offered, every status of the event copied from and the fresh ids of
 * the copied items are proven by CopyAStandSetupTest, ShowAnEventTest and the integration tests; the dialog, its
 * recap, « Choisir un autre événement », « Annuler » and the refusals shown by the screen tests. Here, the journeys of
 * the organizer who copies the stand setup of another event, changes what was copied, and copies a closed stand,
 * through the real stack.
 */
test.describe('CopyAStandSetup', () => {
  const lemonade = 'Lemonade 25 cl';
  const crepe = 'Crêpe';
  const lastYear = { date: '2026-06-13', cashFloatCents: 15000, volunteerAccessCode: '4821' } as const;
  const thisYear = { date: '2027-06-12', cashFloatCents: 20000, volunteerAccessCode: '7350' } as const;

  /**
   * « Lemonade 25 cl » in Boissons at 2,00 €, then « Crêpe » in Nourriture at 2,50 €; cups lent at 2,00 €, no card
   * payments. Prepared through the API, once logged in. Returns its id.
   */
  async function aStandSetupToCopy(organizer: Organizer, name: string): Promise<string> {
    const eventId = await organizer.hasPreparedAnEvent({ name, ...lastYear });
    await organizer.hasAddedAnItemToTheMenu(eventId, { name: lemonade, category: 'DRINK', priceCents: 200 });
    await organizer.hasAddedAnItemToTheMenu(eventId, { name: crepe, category: 'FOOD', priceCents: 250 });
    await organizer.hasSetTheCupDeposit(eventId, 200);
    await organizer.hasDeclaredThatTheStandHasNoPaymentTerminal(eventId);
    return eventId;
  }

  /** Just prepared: an empty menu, no cups lent, card payments accepted. Returns its id. */
  function aNewEvent(organizer: Organizer, name: string): Promise<string> {
    return organizer.hasPreparedAnEvent({ name, ...thisYear });
  }

  async function seesTheMenuOfLastYear(organizer: Organizer, crepePrice = '2,50 €'): Promise<void> {
    await organizer.seesTheMenu([lemonade, crepe]);
    await organizer.seesTheMenuItem({ name: lemonade, category: 'Boissons', price: '2,00 €' });
    await organizer.seesTheMenuItem({ name: crepe, category: 'Nourriture', price: crepePrice });
  }

  // Split from the copy itself: with every event the suite prepared listed in the dialog, one journey ran past 30 s.
  test('organizer sees what copying the stand setup of another event changes, before copying it', async ({ page }) => {
    const organizer = new Organizer(page);
    const schoolFair2026 = uniqueName('School fair 2026');
    const schoolFair2027 = uniqueName('School fair 2027');
    const bingo = uniqueName('Bingo');

    await given(`« School fair 2026 » has « ${lemonade} » in Boissons at 2,00 €, then « ${crepe} » in Nourriture at 2,50 €, lends cups at 2,00 € and takes no card payments`, async () => {
      await organizer.isLoggedIn();
      await aStandSetupToCopy(organizer, schoolFair2026);
    });

    await given('« Bingo » has an empty menu and lends cups at 1,00 €', async () => {
      const bingoId = await organizer.hasPreparedAnEvent({ name: bingo, ...lastYear });
      await organizer.hasSetTheCupDeposit(bingoId, 100);
    });

    let schoolFair2027Id = '';
    await given('« School fair 2027 » was just prepared', async () => {
      schoolFair2027Id = await aNewEvent(organizer, schoolFair2027);
    });

    await when('the organizer opens the page of « School fair 2027 »', async () => {
      await organizer.opensTheEventPage(schoolFair2027Id);
    });

    await then(page, 'it shows an empty menu, « Consigne gobelet : aucune » and « Paiement par carte bancaire : accepté »', async () => {
      await organizer.seesAnEmptyMenu();
      await organizer.seesThatTheStandLendsNoCups();
      await organizer.seesCardPayment('accepté');
    });

    await and(page, "the organizer is offered « Reprendre la carte et les réglages d'un événement »", async () => {
      await organizer.isOfferedToCopyAStandSetup();
    });

    await when('they choose an event to copy from', async () => {
      await organizer.choosesAStandSetupToCopy();
    });

    await then(page, 'they are offered « School fair 2026 », « 2 articles · consigne gobelet : 2,00 € », but not « Bingo », whose menu is empty', async () => {
      await organizer.isOfferedTheStandSetupOf(schoolFair2026, '2 articles · consigne gobelet : 2,00 €');
      await organizer.isNotOfferedTheStandSetupOf(bingo);
    });

    await when('they pick « School fair 2026 »', async () => {
      await organizer.picksTheStandSetupOf(schoolFair2026);
    });

    await then(page, 'they read that « School fair 2027 » will take 2 articles, a cup deposit of 2,00 € instead of none, card payments not accepted instead of accepted', async () => {
      await organizer.seesWhatTheEventWillTake(schoolFair2026, {
        menu: '2 articles',
        cupDeposit: '2,00 € au lieu de : aucune',
        cardPayment: 'non accepté au lieu de : accepté',
      });
    });
  });

  test('organizer copies the menu, the cup deposit and the payment terminal of another event into a new one', async ({ page }) => {
    const organizer = new Organizer(page);
    const schoolFair2026 = uniqueName('School fair 2026');
    const schoolFair2027 = uniqueName('School fair 2027');

    await given(`« School fair 2026 » has « ${lemonade} », then « ${crepe} », lends cups at 2,00 € and takes no card payments; « School fair 2027 » was just prepared, open on its page`, async () => {
      await organizer.isLoggedIn();
      await aStandSetupToCopy(organizer, schoolFair2026);
      const schoolFair2027Id = await aNewEvent(organizer, schoolFair2027);
      await organizer.opensTheEventPage(schoolFair2027Id);
      await organizer.seesAnEmptyMenu();
    });

    await when('the organizer copies the stand setup of « School fair 2026 »', async () => {
      await organizer.copiesTheStandSetupOf(schoolFair2026);
    });

    await then(page, 'they read « Carte et réglages de « School fair 2026 » repris. »', async () => {
      await organizer.seesTheStandSetupCopiedFrom(schoolFair2026);
    });

    await and(page, `the menu of « School fair 2027 » shows « ${lemonade} », Boissons, 2,00 €, then « ${crepe} », Nourriture, 2,50 €, with « Consigne gobelet : 2,00 € » and « Paiement par carte bancaire : non accepté »`, async () => {
      await seesTheMenuOfLastYear(organizer);
      await organizer.seesThatTheStandLendsCupsAt('2,00 €');
      await organizer.seesCardPayment('non accepté');
    });

    await and(page, 'they are no longer offered to copy a stand setup, and can open the stand', async () => {
      await organizer.isNotOfferedToCopyAStandSetup();
      await organizer.canOpenTheStand();
    });

    await and(page, 'it is stored: the page shows the same once reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await seesTheMenuOfLastYear(organizer);
      await organizer.seesThatTheStandLendsCupsAt('2,00 €');
      await organizer.seesCardPayment('non accepté');
      await organizer.isNotOfferedToCopyAStandSetup();
    });
  });

  test('organizer changes what was copied, and the event copied from stays as it was', async ({ page }) => {
    const organizer = new Organizer(page);
    const schoolFair2026 = uniqueName('School fair 2026');
    const schoolFair2027 = uniqueName('School fair 2027');
    let schoolFair2026Id = '';

    await given(`the stand setup of « School fair 2026 » (« ${crepe} » at 2,50 €, cups lent at 2,00 €, no card payments) was copied into « School fair 2027 », open on its page`, async () => {
      await organizer.isLoggedIn();
      schoolFair2026Id = await aStandSetupToCopy(organizer, schoolFair2026);
      const schoolFair2027Id = await aNewEvent(organizer, schoolFair2027);
      await organizer.hasCopiedTheStandSetup(schoolFair2027Id, schoolFair2026Id);
      await organizer.opensTheEventPage(schoolFair2027Id);
      await seesTheMenuOfLastYear(organizer);
    });

    await when(`the organizer revises « ${crepe} » to 3,00 €, sets the cup deposit to 1,00 € and accepts card payments for « School fair 2027 »`, async () => {
      await organizer.revisesAMenuItem(crepe, { name: crepe, category: 'Nourriture', price: '3,00' });
      await organizer.setsTheCupDeposit('1,00');
      await organizer.declaresThatTheStandHasAPaymentTerminal();
    });

    await then(page, `« School fair 2027 » shows « ${crepe} » at « 3,00 € », « Consigne gobelet : 1,00 € » and « Paiement par carte bancaire : accepté »`, async () => {
      await seesTheMenuOfLastYear(organizer, '3,00 €');
      await organizer.seesThatTheStandLendsCupsAt('1,00 €');
      await organizer.seesCardPayment('accepté');
    });

    await and(page, `« School fair 2026 » still shows « ${crepe} » at « 2,50 € », « Consigne gobelet : 2,00 € » and « Paiement par carte bancaire : non accepté »`, async () => {
      await organizer.opensTheEventPage(schoolFair2026Id);
      await seesTheMenuOfLastYear(organizer);
      await organizer.seesThatTheStandLendsCupsAt('2,00 €');
      await organizer.seesCardPayment('non accepté');
    });
  });

  test('organizer copies the stand setup of an event whose stand is closed', async ({ page }) => {
    const organizer = new Organizer(page);
    const schoolFair2026 = uniqueName('School fair 2026');
    const schoolFair2027 = uniqueName('School fair 2027');

    await given(`the stand of « School fair 2026 », with « ${lemonade} », then « ${crepe} » on its menu, is closed`, async () => {
      await organizer.isLoggedIn();
      const schoolFair2026Id = await aStandSetupToCopy(organizer, schoolFair2026);
      await organizer.hasOpenedTheStand(schoolFair2026Id);
      await organizer.hasClosedTheStand(schoolFair2026Id);
    });

    await given('« School fair 2027 » was just prepared, open on its page', async () => {
      const schoolFair2027Id = await aNewEvent(organizer, schoolFair2027);
      await organizer.opensTheEventPage(schoolFair2027Id);
      await organizer.seesAnEmptyMenu();
    });

    await when('the organizer copies the stand setup of « School fair 2026 »', async () => {
      await organizer.copiesTheStandSetupOf(schoolFair2026);
    });

    await then(page, `the menu of « School fair 2027 » shows « ${lemonade} », then « ${crepe} »`, async () => {
      await seesTheMenuOfLastYear(organizer);
    });

    await and(page, '« School fair 2027 » is still in preparation, its stand ready to be opened', async () => {
      await organizer.seesTheEventStatus('En préparation');
      await organizer.canOpenTheStand();
    });
  });
});
