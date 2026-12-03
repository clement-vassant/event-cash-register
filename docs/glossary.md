# Glossaire

Le langage ubiquitaire de la caisse buvette : on parle français avec les bénévoles et l'organisateur, le code est en anglais, et chaque terme a une seule traduction. Une classe, une méthode ou une erreur qui n'emploie pas ces mots signale un modèle flou.

## Termes présents dans le code

| Terme métier | Dans le code | Définition |
|---|---|---|
| Organisateur | jeton de session organisateur (`/api/organizer/session`, JWT de scope `ORGANIZER`) | La personne qui prépare l'événement ; elle se connecte avec le mot de passe unique fixé au déploiement |
| Bénévole | | La personne qui encaisse pendant l'événement, sur son téléphone |
| Événement | `Event` | Une soirée ou une journée de buvette, avec son fond de caisse et son code d'accès bénévoles |
| Événement en préparation | `EventInPreparation`, statut `IN_PREPARATION` (« En préparation » à l'écran) | L'état dans lequel naît un événement, avant l'ouverture de la buvette |
| Préparer un événement | `EventInPreparation.prepare()`, use case `PrepareAnEvent` | Créer l'événement avant le jour J ; sa carte est vide tant qu'on ne l'a pas composée |
| Afficher un événement | use case `ShowAnEvent`, lecture `EventView` | Relire un événement : nom, date, fond de caisse, code d'accès et statut |
| Nom de l'événement | `EventName` | Non vide (espaces autour retirés), 80 caractères au plus |
| Date de l'événement | `EventDate` | Le jour de l'événement ; une date passée est acceptée |
| Fond de caisse | `CashFloat` | Espèces présentes dans la caisse à l'ouverture, 0 € ou plus |
| Montant | `Money` | Un montant en centimes, jamais en flottant ; il peut être négatif, chaque notion bâtie dessus fixe ses bornes |
| Code d'accès bénévoles | `VolunteerAccessCode` | 4 à 6 chiffres choisis par l'organisateur, que les bénévoles tapent pour ouvrir l'écran de vente ; gardé en clair (zéro initial compris) et retrouvé sur la page de l'événement, jamais écrit dans les journaux |

Refus métier en préparation (`EventPreparationError`) : `EmptyEventName`, `EventNameTooLong`, `NegativeCashFloat`, `InvalidVolunteerAccessCode`. Refus en lecture (`EventLookupError`) : `EventNotFound`.

On dit « écriture » pour un use case qui modifie un agrégat, plutôt que « commande », mot réservé à la commande du client.

## Termes prévus, pas encore dans le code

Ils viennent du design et peuvent encore changer avec la revue du modèle.

| Terme métier | Dans le code | Définition |
|---|---|---|
| Carte | `Menu` (UC2) | Les articles proposés à la vente pour un événement ; l'écran de l'événement l'affiche déjà, vide |
| Ouvrir la buvette | `open()` | Autoriser les ventes ; les prix sont figés |
| Clôturer la buvette | `close()` | Compter la caisse ; plus aucune vente possible |
| Article | `MenuItem` | Une boisson ou un en-cas de la carte, avec un prix |
| Servi en gobelet | `servedInCup` | L'article déclenche une consigne |
| En rupture | `soldOut` | Article temporairement retiré de la vente pendant le service |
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
