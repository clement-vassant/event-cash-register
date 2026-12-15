# Use cases

The living spec of each shipped use case, written in the ubiquitous language of the code (class, use case and error names, glossary terms in [glossary.md](../glossary.md)). French appears only for on-screen labels, quoted (« Nouvel événement »).

A use case is shipped when its tests pass. For each use case, its file says what the implementation must do, as a Gherkin `Feature`: a short description (what it does, who), then each business rule as a `Rule:`, illustrated by one or more `Example:`s. It does not name tests: each example must be covered by a test at the right level (use case, integration, repository, screen or end-to-end), and the tests are found in the code. Scenarios are declarative: they say what the user does and observes, never how (no clicks, fields, routes or HTTP codes; a refusal is named by its domain error); each example illustrates one rule, with one `When` and real data that matters to the outcome. Behaviours shared by every use case (no valid organizer session, server unreachable, event changed meanwhile, an action whose link is missing) are written once, in [Common behaviours](common-behaviours.md), rather than in each use case. The `writing-bdd-scenarios` skill holds the full formulation rules.

One file per use case, plus the behaviours they share:

- [Common behaviours](common-behaviours.md)
- [UC1. Prepare an event](prepare-an-event.md), with [Organizer login](organizer-login.md)
- [UC2. Compose the menu](compose-the-menu.md)
- [UC3. Set the cup deposit](set-the-cup-deposit.md)
- [Set the payment terminal](set-the-payment-terminal.md)
- [UC4. Open the stand](open-the-stand.md)
- [UC5. Enter the cash register](enter-the-cash-register.md)
- [UC6. Take an order](take-an-order.md)
- [UC7. Pay an order](pay-an-order.md)
- [UC8. Cancel a sale](cancel-a-sale.md)
- [UC9. Return cups](return-cups.md)
- [UC10. Close the stand](close-the-stand.md), with the report of the event
- [UC11. List the sales](list-the-sales.md)
- [UC12. Cancel a sale afterwards](cancel-a-sale-afterwards.md)
- [List my events](list-my-events.md)
- [Copy a stand setup](copy-a-stand-setup.md)

A new use case gets its own file, named after the use case in kebab case (`ListMyEvents` → `list-my-events.md`), and its line in this list.
