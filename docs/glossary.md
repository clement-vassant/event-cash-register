# Glossaire

Le langage ubiquitaire de la caisse buvette : on parle français avec les bénévoles et l'organisateur, le code est en anglais, et chaque terme a une seule traduction. Une classe, une méthode ou une erreur qui n'emploie pas ces mots signale un modèle flou.

## Termes présents dans le code

| Terme métier | Dans le code | Définition |
|---|---|---|
| Association | `AssociationId` | Le tenant de l'application (une association sportive, culturelle ou autre) : elle possède ses événements, et aucune association ne voit ceux d'une autre |
| Organisateur | jeton de session organisateur (`/api/organizer/session`, JWT de scope `ORGANIZER` dont le sujet est l'`AssociationId`) | La personne qui prépare les événements de son association ; elle se connecte avec le mot de passe fixé au déploiement |
| Mes événements | use case `ListMyEvents`, lecture `EventSummaryView` | Les événements de l'association de l'organisateur, à venir d'abord |
| Bénévole | | La personne qui encaisse pendant l'événement, sur son téléphone |
| Événement | `Event` | Une soirée ou une journée de buvette, avec son fond de caisse et son code d'accès bénévoles |
| Événement en préparation | `EventInPreparation`, statut `IN_PREPARATION` (« En préparation » à l'écran) | L'état dans lequel naît un événement, avant l'ouverture de la buvette ; le seul où la carte se compose |
| Buvette | *stand* (`OpenTheStand`, `openTheStand()`) | Le comptoir de l'événement, où les bénévoles servent et encaissent ; son état reste celui de l'événement (`OpenEvent`). On ne dit pas *bar* |
| Ouvrir la buvette | use case `OpenTheStand`, action `OPEN_THE_STAND`, `openTheStand()`, garde `canOpenTheStand()` | Faire passer l'événement en préparation à `OpenEvent`, si sa carte a au moins un article : la carte et la consigne gobelet sont figées. La date de l'événement ne conditionne pas l'ouverture |
| Buvette ouverte | `OpenEvent`, statut `OPEN` (« Ouverte » à l'écran) | L'événement pendant le service : sa carte et sa consigne gobelet ne changent plus, et il n'offre aucune action |
| Caisse bénévoles | `hasAVolunteerCashRegister` (dans `EventView`), `cashRegisterPath` dans l'API (`/caisse/{eventId}`, route du front) | La page que les bénévoles ouvrent sur leur téléphone, par le QR code que l'organisateur partage une fois la buvette ouverte ; le chemin n'existe que pour un événement ouvert |
| Préparer un événement | `EventInPreparation.prepare()`, use case `PrepareAnEvent` | Créer l'événement avant le jour J, avec une carte vide |
| Afficher un événement | use case `ShowAnEvent`, lecture `EventView` | Relire un événement : nom, date, fond de caisse, code d'accès, statut, consigne gobelet et carte |
| Nom de l'événement | `EventName` | Non vide (espaces autour retirés), 80 caractères au plus |
| Date de l'événement | `EventDate` | Le jour de l'événement ; une date passée est acceptée |
| Fond de caisse | `CashFloat` | Espèces présentes dans la caisse à l'ouverture, 0 € ou plus |
| Montant | `Money` | Un montant en centimes, jamais en flottant ; il peut être négatif, chaque notion bâtie dessus fixe ses bornes |
| Code d'accès bénévoles | `VolunteerAccessCode` | 4 à 6 chiffres choisis par l'organisateur, que les bénévoles tapent pour ouvrir l'écran de vente ; gardé en clair (zéro initial compris) et retrouvé sur la page de l'événement, jamais écrit dans les journaux |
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
| Action disponible | `EventAction`, `availableActions` | Ce que l'état de l'événement permet de faire maintenant : en préparation, ajouter, modifier et retirer un article, fixer la consigne gobelet et, si la carte a au moins un article, ouvrir la buvette ; une buvette ouverte n'en offre aucune. Une action porte le nom de son use case ; l'API en fait un lien, et l'écran n'affiche le bouton que si ce lien est là |

Refus métier (`DomainException`), chacun dans une seule catégorie. Règle non respectée (`RejectedException`) : `EmptyEventName`, `EventNameTooLong`, `NegativeCashFloat`, `InvalidVolunteerAccessCode`, `EmptyMenuItemName`, `MenuItemNameTooLong`, `InvalidPrice`, `NegativeCupDeposit` ; plusieurs à la fois sur un même formulaire : `Rejections` (vérifiés ensemble par `checkAll`). Élément introuvable (`NotFoundException`) : `EventNotFound`, `MenuItemNotFound`. Conflit avec l'état actuel (`ConflictException`) : `EventChangedMeanwhile` (l'événement a été modifié entre la lecture et l'enregistrement), `MenuItemNameAlreadyTaken`, `EventNotInPreparation` (l'événement n'est plus en préparation : buvette déjà ouverte, ou carte et consigne figées), `EmptyMenu` (ouvrir la buvette avec une carte vide).

On dit « écriture » pour un use case qui modifie un agrégat, plutôt que « commande », mot réservé à la commande du client.

## Termes prévus, pas encore dans le code

Ils viennent du design et peuvent encore changer avec la revue du modèle.

| Terme métier | Dans le code | Définition |
|---|---|---|
| Clôturer la buvette | `closeTheStand()` | Faire passer l'événement ouvert à `ClosedEvent` : compter la caisse ; plus aucune vente possible |
| Buvette clôturée | `ClosedEvent` | L'événement après le service : la carte ne change plus |
| En rupture | `soldOut` | Article temporairement retiré de la vente pendant le service ; il reste sur la carte, à son prix |
| Commande | `Order` | Ce que le bénévole compose pour un client, avant paiement |
| Rendre des gobelets | `returnCups()` | Rembourser la consigne de gobelets rapportés |
| Vente | `Sale` | Une commande payée, figée (prix et libellés recopiés) |
| Encaisser en espèces / par carte | `payInCash()` / `payByCard()` | Transformer la commande en vente |
| Espèces reçues | `CashTendered` | Ce que le client donne en espèces |
| Monnaie à rendre | `ChangeDue` | Espèces reçues moins le total |
| Comptage de caisse | `CashCount` | Espèces comptées à la clôture, et l'écart avec l'attendu |
| Écart de caisse | `CashDiscrepancy` | Compté moins attendu |
| Bilan | `EventReport` | Totaux par moyen de paiement, par article, consignes et écart |

Un article (`MenuItem`) n'est pas une ligne de vente (`SaleLine`) : l'article peut changer de prix en préparation, la ligne de vente garde le prix payé.
