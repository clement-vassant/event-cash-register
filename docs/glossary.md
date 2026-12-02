# Glossaire

Le langage ubiquitaire de la caisse buvette : on parle français avec les bénévoles et l'organisateur, le code est en anglais, et chaque terme a une seule traduction. Une classe, une méthode ou une erreur qui n'emploie pas ces mots signale un modèle flou.

## Termes présents dans le code

| Terme métier | Dans le code | Définition |
|---|---|---|
| Organisateur | session organisateur (`/api/organizer/session`, rôle `ROLE_ORGANIZER`) | La personne qui prépare l'événement ; elle se connecte avec le mot de passe unique fixé au déploiement |
| Bénévole | | La personne qui encaisse pendant l'événement, sur son téléphone |
| Événement | `Event` | Une soirée ou une journée de buvette, avec son fond de caisse et son code d'accès bénévoles |
| Événement en préparation | `EventInPreparation`, statut `IN_PREPARATION` (« En préparation » à l'écran) | L'état dans lequel naît un événement, avant l'ouverture de la buvette ; le seul où la carte se compose |
| Buvette ouverte | `OpenEvent`, statut `OPEN` (« Buvette ouverte » à l'écran) | L'événement pendant le service : les prix sont figés, seuls les articles en rupture changent. L'état se relit, mais aucun use case n'y mène encore |
| Buvette clôturée | `ClosedEvent`, statut `CLOSED` (« Buvette clôturée » à l'écran) | L'événement après le service : la carte ne change plus. L'état se relit, mais aucun use case n'y mène encore |
| Préparer un événement | `EventInPreparation.prepare()`, use case `PrepareAnEvent` | Créer l'événement avant le jour J, avec une carte vide |
| Afficher un événement | use case `ShowAnEvent`, lecture `EventView` | Relire un événement : nom, date, fond de caisse, code d'accès, statut et carte |
| Nom de l'événement | `EventName` | Non vide (espaces autour retirés), 80 caractères au plus |
| Date de l'événement | `EventDate` | Le jour de l'événement ; une date passée est acceptée |
| Fond de caisse | `CashFloat` | Espèces présentes dans la caisse à l'ouverture, 0 € ou plus |
| Montant | `Money` | Un montant en centimes, jamais en flottant ; il peut être négatif, chaque notion bâtie dessus fixe ses bornes |
| Code d'accès bénévoles | `VolunteerAccessCode` | 4 à 6 chiffres choisis par l'organisateur, que les bénévoles tapent pour ouvrir l'écran de vente ; gardé en clair (zéro initial compris) et retrouvé sur la page de l'événement, jamais écrit dans les journaux |
| Carte | `Menu` | Les articles proposés à la vente pour un événement, dans l'ordre où ils ont été ajoutés ; c'est l'ordre de la caisse |
| Article | `MenuItem`, identifié par `MenuItemId` | Une boisson ou un en-cas de la carte : nom, catégorie, prix, servi en gobelet ou non |
| Nom de l'article | `MenuItemName` | Non vide, 40 caractères au plus, espaces autour retirés et espaces répétés réduits à un seul ; deux articles d'une même carte ne peuvent pas porter le même nom, sans tenir compte de la casse (« Crêpe » et « Crepe » restent deux noms) |
| Catégorie | `Category` : `DRINK` (« Boissons »), `FOOD` (« Nourriture ») | Le rayon de l'article sur la carte |
| Prix | `Price` | Le prix de vente d'un article, en centimes, strictement supérieur à 0 € |
| Servi en gobelet | `servedInCup` | L'article déclenche une consigne (« Gobelet » à l'écran) |
| En rupture | `soldOut` (« En rupture » à l'écran) | Article temporairement retiré de la vente pendant le service ; il reste sur la carte, à son prix. Seul un événement ouvert en a (`OpenEvent.soldOut`) |
| Ajouter un article | use case `AddAMenuItem` | Mettre un article à la suite de la carte, en préparation |
| Modifier un article | use case `ReviseAMenuItem` | Remplacer tout l'article (nom, catégorie, prix, gobelet), qui garde sa place sur la carte, en préparation |
| Retirer un article | use case `RemoveAMenuItem` | Enlever un article de la carte, en préparation ; son nom redevient libre |
| Marquer en rupture | use case `MarkAMenuItemSoldOut` | Retirer un article de la vente, buvette ouverte ; le refaire ne change rien |
| Remettre en vente | use case `PutAMenuItemBackOnSale` | Rendre à la vente un article en rupture, buvette ouverte ; le refaire ne change rien |

Refus métier en préparation (`EventPreparationError`) : `EmptyEventName`, `EventNameTooLong`, `NegativeCashFloat`, `InvalidVolunteerAccessCode`. Refus en lecture (`EventLookupError`) : `EventNotFound`. Refus sur la carte (`MenuError`) : `EmptyMenuItemName`, `MenuItemNameTooLong`, `InvalidPrice`, `MenuItemNameAlreadyTaken`, `MenuItemNotFound`, `MenuNoLongerRevisable` (la buvette n'est plus en préparation), `BarNotOpen` (rupture demandée hors service), `EventChangedMeanwhile` (l'événement a été modifié entre la lecture et l'enregistrement), et `EventNotFound`.

On dit « écriture » pour un use case qui modifie un agrégat, plutôt que « commande », mot réservé à la commande du client.

## Termes prévus, pas encore dans le code

Ils viennent du design et peuvent encore changer avec la revue du modèle.

| Terme métier | Dans le code | Définition |
|---|---|---|
| Ouvrir la buvette | `open()` | Faire passer l'événement en préparation à `OpenEvent` : les ventes sont autorisées, les prix figés |
| Clôturer la buvette | `close()` | Faire passer l'événement ouvert à `ClosedEvent` : compter la caisse ; plus aucune vente possible |
| Commande | `Order` | Ce que le bénévole compose pour un client, avant paiement |
| Consigne | `CupDeposit` | Montant ajouté pour chaque gobelet servi |
| Rendre des gobelets | `returnCups()` | Rembourser la consigne de gobelets rapportés |
| Vente | `Sale` | Une commande payée, figée (prix et libellés recopiés) |
| Encaisser en espèces / par carte | `payInCash()` / `payByCard()` | Transformer la commande en vente |
| Espèces reçues | `CashTendered` | Ce que le client donne en espèces |
| Monnaie à rendre | `ChangeDue` | Espèces reçues moins le total |
| Comptage de caisse | `CashCount` | Espèces comptées à la clôture, et l'écart avec l'attendu |
| Écart de caisse | `CashDiscrepancy` | Compté moins attendu |
| Bilan | `EventReport` | Totaux par moyen de paiement, par article, consignes et écart |

Un article (`MenuItem`) n'est pas une ligne de vente (`SaleLine`) : l'article peut changer de prix en préparation, la ligne de vente garde le prix payé.
