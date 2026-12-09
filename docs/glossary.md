# Glossaire

Le langage ubiquitaire de la caisse buvette : on parle français avec les bénévoles et l'organisateur, le code est en anglais, et chaque terme a une seule traduction. Une classe, une méthode ou une erreur qui n'emploie pas ces mots signale un modèle flou.

## Termes présents dans le code

| Terme métier | Dans le code | Définition |
|---|---|---|
| Association | `AssociationId` | Le tenant de l'application (une association sportive, culturelle ou autre) : elle possède ses événements, et aucune association ne voit ceux d'une autre |
| Organisateur | jeton de session organisateur (`/api/organizer/session`, JWT de scope `ORGANIZER` dont le sujet est l'`AssociationId`) | La personne qui prépare les événements de son association ; elle se connecte avec le mot de passe fixé au déploiement |
| Mes événements | `MyEvents` (collection d'`EventSummary`), use case `ListMyEvents`, lecture `EventSummaryView` | Les événements de l'association de l'organisateur, à venir d'abord |
| Bénévole | session bénévole (`VolunteerSession`) | La personne qui encaisse pendant l'événement, sur son téléphone ; elle n'a pas de compte : le code d'accès bénévoles lui ouvre la caisse d'un événement |
| Événement | `Event` | Une soirée ou une journée de buvette telle que l'organisateur la configure : son nom, sa date, son fond de caisse, son code d'accès bénévoles, sa carte et sa consigne gobelet. Le service lui-même est celui de sa buvette |
| Événement en préparation | `EventInPreparation`, statut `IN_PREPARATION` (« En préparation » à l'écran) | L'état dans lequel naît un événement, avant l'ouverture de la buvette ; le seul où la carte se compose |
| Buvette | `Stand` (agrégat, `domain.stand`), identifiée par l'`EventId` de son événement | Le service de l'événement : le comptoir où les bénévoles, l'organisateur compris, servent et encaissent ; une buvette par événement. Elle n'a encore rien à elle : elle se relit depuis son événement (`Stand.of(event)`), dont la carte et la consigne gobelet sont figées une fois la buvette ouverte. On ne dit pas *bar* |
| Buvette pas encore ouverte | `StandNotYetOpen` | La buvette d'un événement en préparation : personne n'y entre (`EventNotOpen`), et elle n'offre aucune action |
| Ouvrir la buvette | use case `OpenTheStand`, action `OPEN_THE_STAND`, `openTheStand()`, garde `canOpenTheStand()` | Faire passer l'événement en préparation à `OpenEvent`, si sa carte a au moins un article : la carte et la consigne gobelet sont figées. La date de l'événement ne conditionne pas l'ouverture |
| Buvette ouverte | `OpenStand` ; côté événement `OpenEvent`, statut `OPEN` (« Ouverte » à l'écran) | La buvette pendant le service, avec la carte et la consigne gobelet figées à l'ouverture : ses bénévoles y entrent et y saisissent les commandes depuis la caisse. L'événement ouvert (`OpenEvent`) ne change plus et n'offre aucune action à l'organisateur |
| Caisse bénévoles | `hasAVolunteerCashRegister` (dans `EventView`), `cashRegisterPath` dans l'API (`/caisse/{eventId}`, route du front) | La page que les bénévoles ouvrent sur leur téléphone, par le QR code que l'organisateur partage une fois la buvette ouverte ; le chemin n'existe que pour un événement ouvert. Elle demande le code d'accès bénévoles, puis montre la caisse |
| Caisse | *cash register* (`CashRegisterView`, `/api/cash-registers/{eventId}`) ; pas un agrégat | Ce que le bénévole voit d'une buvette ouverte une fois entré : le nom de l'événement, sa carte, dans son ordre, avec les prix, et sa consigne gobelet (`lendsCups`, `cupDepositCents`) ; jamais le code d'accès ni le fond de caisse. Elle offre de saisir une commande (lien `takeAnOrder`). On ne dit pas *till* |
| Entrer dans la caisse | use case `EnterTheCashRegister`, `OpenStand.letInAVolunteer()` | Taper le code d'accès bénévoles d'une buvette ouverte pour ouvrir sa caisse sur son téléphone ; n'existe que sur `OpenStand` (`StandRepository.getOpen()`), et ne modifie ni la buvette ni l'événement. L'organisateur y entre comme un bénévole, avec le code |
| Afficher la caisse | use case `ShowTheCashRegister`, lecture `CashRegisterView` | Relire la caisse d'une buvette ouverte avec une session bénévole de cet événement |
| Saisir une commande | use case `TakeAnOrder`, `OpenStand.takeAnOrder()`, action `TAKE_AN_ORDER`, lien `takeAnOrder` de la caisse | Composer au comptoir la commande d'un client, article par article et gobelet par gobelet, et lire son total calculé par l'API ; n'existe que sur `OpenStand` (`StandRepository.getOpen()`). Ce n'est pas une écriture : rien n'est enregistré, la commande en cours reste sur le téléphone. On ne dit pas « prendre une commande » |
| Commande | `Order` (value object) | Ce que le bénévole compose pour un client, au prix de la carte et à la consigne gobelet de la buvette ouverte, avant paiement : ses lignes, ses gobelets, la consigne de la commande et son total. Elle n'est pas enregistrée tant qu'elle n'est pas payée : l'encaisser l'enregistre comme une vente. Une commande vide (`isEmpty()` : ni article ni gobelet) n'offre aucune action ; sinon elle offre `PAY_AN_ORDER_IN_CASH` et `PAY_AN_ORDER_BY_CARD` (`Order.availableActions`) |
| Encaisser en espèces | use case `PayAnOrderInCash`, `OpenStand.payAnOrderInCash()`, action `PAY_AN_ORDER_IN_CASH`, lien `payAnOrderInCash` du total de la commande | Faire payer la commande en espèces (« Espèces ») et l'enregistrer comme une vente de l'événement, au prix de la carte et à la consigne gobelet figées ; n'existe que sur `OpenStand`. Les espèces reçues et la monnaie à rendre restent hors de l'application |
| Encaisser par carte | use case `PayAnOrderByCard`, `OpenStand.payAnOrderByCard()`, action `PAY_AN_ORDER_BY_CARD`, lien `payAnOrderByCard` du total de la commande | Faire payer la commande par carte sur le terminal de paiement (« Carte »), une fois que le bénévole a confirmé que le terminal a accepté le paiement, et l'enregistrer comme une vente de l'événement ; n'existe que sur `OpenStand`. Une action à part, pour qu'une buvette sans terminal puisse ne pas l'offrir |
| Vente | `Sale` (agrégat, `domain.sale`), port `SaleRepository` | Une commande payée, figée : ses lignes (noms et prix recopiés), ses gobelets à la consigne payée, son moyen de paiement et l'heure du paiement (`paidAt`) ; son total se calcule à partir d'eux |
| Identifiant de vente | `SaleId` | Tiré au hasard par le téléphone pour chaque commande à encaisser : encaisser de nouveau sous le même identifiant (la réponse s'est perdue) n'enregistre qu'une vente, qui garde l'heure du premier paiement |
| Ligne de vente | `SaleLine` | Un article d'une vente, au nom et au prix qu'il avait sur la carte au paiement, avec sa quantité et son montant |
| Moyen de paiement | `PaymentMethod` : `CASH` (« Espèces »), `CARD` (« Carte ») | Comment le client a payé la vente ; une information seulement, aucune règle n'en dépend |
| Ligne de commande | `OrderLine` | Un article de la carte dans une commande, avec sa quantité et son montant (prix × quantité) ; les lignes suivent l'ordre de la carte |
| Sélection de la commande | `OrderSelection` | Ce que le bénévole choisit pour un client au comptoir, avant tout prix : les articles choisis (`SelectedItems`, chacun avec sa quantité) et le nombre de gobelets. La caisse la chiffre en commande (`OpenStand.takeAnOrder`) |
| Quantité | `Quantity` | Combien de fois un article est dans la commande : 1 ou plus (`InvalidQuantity` sinon) ; un article à 0 n'a pas de ligne |
| Nombre de gobelets | `CupCount` | Combien de gobelets réutilisables le client prend avec la commande : 0 ou plus (`InvalidCupCount` sinon), 0 par défaut, jamais imposé par les articles ; une buvette qui ne prête pas de gobelets refuse tout gobelet (`StandLendsNoCups`) |
| Consigne de la commande | `Order.cupDepositTotal` | Le nombre de gobelets multiplié par la consigne gobelet de la buvette |
| Total | `Order.total` | Le montant des lignes de la commande plus la consigne de la commande ; calculé par l'API, l'écran l'affiche (« Total : 8,50 € ») |
| Session bénévole | `VolunteerSession`, port `VolunteerSessions`, adaptateur `VolunteerSessionTokens` (JWT de scope `VOLUNTEER` dont le sujet est l'`EventId`) | Ce que reçoit le bénévole qui a tapé le bon code : il reste dans la caisse de cet événement seulement, 12 heures, sur ce téléphone, sans retaper le code ; elle n'ouvre aucun écran organisateur |
| Téléphone | en-tête `X-Device-Id` (pas de type dans le domaine) | L'appareil sur lequel un bénévole tape le code, connu par un identifiant que le téléphone tire au hasard une fois, garde et envoie avec chaque code ; il sert à compter les codes faux d'un téléphone. Vider les données du navigateur ou en changer donne un nouveau téléphone |
| Code d'accès faux | refus `WrongVolunteerAccessCode` | Un code tapé qui n'est pas le code d'accès bénévoles de l'événement, y compris un code mal formé ; la buvette dit seulement si le code est le bon, c'est la limite des codes faux qui les compte |
| Trop d'essais | `WrongAccessCodeLimit` et `WrongAccessCodeLimitFilter` (`infrastructure.security`), code d'API `TOO_MANY_WRONG_ACCESS_CODES` ; pas un refus métier | 5 codes faux en une minute sur un téléphone, ou 30 pour l'événement tous téléphones confondus : l'essai suivant est alors refusé, même avec le bon code, sur ce téléphone ou pour tout nouveau bénévole. Les essais reviennent tous d'un coup à la fin de la minute en cours : un refus dure une minute au plus. Ce n'est pas une règle de la buvette mais une garde placée devant l'entrée dans la caisse |
| Préparer un événement | `EventInPreparation.prepare()`, use case `PrepareAnEvent` | Créer l'événement avant le jour J, avec une carte vide |
| Afficher un événement | use case `ShowAnEvent`, lecture `EventView` | Relire un événement : nom, date, fond de caisse, code d'accès, statut, consigne gobelet et carte |
| Nom de l'événement | `EventName` | Non vide (espaces autour retirés), 80 caractères au plus |
| Date de l'événement | `EventDate` | Le jour de l'événement ; une date passée est acceptée |
| Fond de caisse | `CashFloat` | Espèces présentes dans la caisse à l'ouverture, 0 € ou plus |
| Montant | `Money` | Un montant en centimes, jamais en flottant ; il peut être négatif, chaque notion bâtie dessus fixe ses bornes |
| Code d'accès bénévoles | `VolunteerAccessCode` | 4 à 6 chiffres choisis par l'organisateur, que les bénévoles tapent pour entrer dans la caisse ; gardé en clair (zéro initial compris) et retrouvé sur la page de l'événement, jamais écrit dans les journaux. Le code tapé lui est comparé tel quel (`isTypedAs`, en temps constant) |
| Carte | `Menu` | Les articles proposés à la vente pour un événement, dans l'ordre où ils ont été ajoutés ; c'est l'ordre de la caisse |
| Article | `MenuItem`, identifié par `MenuItemId` | Une boisson ou un en-cas de la carte : nom, catégorie, prix |
| Nom de l'article | `MenuItemName` | Non vide, 40 caractères au plus, espaces autour retirés, espaces répétés réduits à un seul, forme Unicode composée (NFC), casse gardée telle que saisie ; deux articles d'une même carte ne peuvent pas porter le même nom, sans tenir compte de la casse (`isSameNameAs`), mais les accents comptent (« Crêpe » et « Crepe » restent deux noms) |
| Catégorie | `Category` : `DRINK` (« Boissons »), `FOOD` (« Nourriture ») | Le rayon de l'article sur la carte |
| Prix | `Price` | Le prix de vente d'un article, en centimes, strictement supérieur à 0 € |
| Ajouter un article | use case `AddAMenuItem`, action `ADD_A_MENU_ITEM`, `addAMenuItem()` | Mettre un article à la suite de la carte, en préparation |
| Modifier un article | use case `ReviseAMenuItem`, action `REVISE_A_MENU_ITEM`, `reviseAMenuItem()` | Remplacer tout l'article (nom, catégorie, prix), qui garde sa place sur la carte, en préparation |
| Retirer un article | use case `RemoveAMenuItem`, action `REMOVE_A_MENU_ITEM`, `removeAMenuItem()` | Enlever un article de la carte, en préparation ; son nom redevient libre |
| Consigne gobelet | `CupDeposit` | Montant payé pour chaque gobelet réutilisable prêté, rendu quand le gobelet revient ; le même pour tous les gobelets de l'événement, 0 € ou plus. Un nouvel événement a une consigne de 0 (`CupDeposit.NONE`) |
| Prêter des gobelets | `lendsCups()` (`lendsCups` dans `EventView`) | Ce que fait la buvette quand la consigne est au-dessus de 0 ; à 0, elle n'en prête pas (« Consigne gobelet : aucune » à l'écran) |
| Fixer la consigne gobelet | use case `SetTheCupDeposit`, action `SET_THE_CUP_DEPOSIT`, `setTheCupDeposit()` | Remplacer la consigne gobelet de l'événement, en préparation |
| Action disponible | `EventAction`, `StandAction`, `availableActions` | Ce que l'état d'un agrégat permet de faire maintenant. Pour l'événement (`EventAction`) : en préparation, ajouter, modifier et retirer un article, fixer la consigne gobelet et, si la carte a au moins un article, ouvrir la buvette ; un événement ouvert n'en offre aucune à l'organisateur. Les actions des bénévoles sont celles de la buvette (`StandAction`) : la buvette ouverte offre `TAKE_AN_ORDER` dans sa caisse, la buvette pas encore ouverte aucune ; une commande qui n'est pas vide offre `PAY_AN_ORDER_IN_CASH` et `PAY_AN_ORDER_BY_CARD`. Une action porte le nom de son use case ; l'API en fait un lien, et l'écran n'affiche le bouton que si ce lien est là |

Refus métier (`DomainException`), chacun dans une seule catégorie. Règle non respectée (`RejectedException`) : `EmptyEventName`, `EventNameTooLong`, `NegativeCashFloat`, `InvalidVolunteerAccessCode`, `EmptyMenuItemName`, `MenuItemNameTooLong`, `InvalidPrice`, `NegativeCupDeposit`, `WrongVolunteerAccessCode` (code d'accès faux), `InvalidQuantity`, `InvalidCupCount`, `StandLendsNoCups` (gobelets dans la commande d'une buvette qui n'en prête pas), `NothingToPay` (encaisser une commande vide) ; plusieurs à la fois sur un même formulaire : `Rejections` (vérifiés ensemble par `checkAll`). Élément introuvable (`NotFoundException`) : `EventNotFound`, `MenuItemNotFound`. Conflit avec l'état actuel (`ConflictException`) : `EventChangedMeanwhile` (l'événement a été modifié entre la lecture et l'enregistrement), `MenuItemNameAlreadyTaken`, `EventNotInPreparation` (l'événement n'est plus en préparation : buvette déjà ouverte, ou carte et consigne figées), `EmptyMenu` (ouvrir la buvette avec une carte vide), `EventNotOpen` (entrer dans la caisse d'un événement encore en préparation), `SaleAlreadyRecorded` (une autre commande déjà payée sous le même identifiant de vente). « Trop d'essais » n'en fait pas partie : la limite des codes faux vit dans l'infrastructure.

On dit « écriture » pour un use case qui modifie un agrégat, plutôt que « commande », mot réservé à la commande du client.

Deux contextes se partagent le domaine : la Préparation (`application.preparation`), côté organisateur, travaille sur l'agrégat `Event` ; l'Encaissement (*checkout*, `application.checkout`), côté bénévoles, sur l'agrégat `Stand`, relu depuis l'événement, qui fait naître les ventes (`Sale`).

## Termes prévus, pas encore dans le code

Ils viennent du design et peuvent encore changer avec la revue du modèle.

| Terme métier | Dans le code | Définition |
|---|---|---|
| Clôturer la buvette | `closeTheStand()` | Faire passer la buvette ouverte à `ClosedStand` : compter la caisse ; plus aucune vente possible. Ce que devient l'événement (`OpenEvent`) se décidera avec ce use case |
| Buvette clôturée | `ClosedStand` | La buvette après le service : plus aucune vente |
| En rupture | `soldOut` (sur `OpenStand`) | Article temporairement retiré de la vente pendant le service ; il reste sur la carte, à son prix |
| Rendre des gobelets | `returnCups()` | Rembourser la consigne de gobelets rapportés |
| Comptage de caisse | `CashCount` | Espèces comptées à la clôture, et l'écart avec l'attendu |
| Écart de caisse | `CashDiscrepancy` | Compté moins attendu |
| Bilan | `EventReport` | Totaux par moyen de paiement, par article, consignes et écart |

Un article (`MenuItem`) n'est pas une ligne de vente (`SaleLine`) : l'article peut changer de prix en préparation, la ligne de vente garde le prix payé.
