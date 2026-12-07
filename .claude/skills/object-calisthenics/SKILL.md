---
name: object-calisthenics
description: Les 9 règles d'object calisthenics, avec un exemple tiré de la caisse buvette pour chacune. À relire pour concevoir un agrégat, un value object ou un use case du domaine, et pour relire un diff du domaine ; c'est un guide de conception, pas une loi à appliquer à tout prix.
---

# Object calisthenics

Neuf contraintes de Jeff Bay (*The ThoughtWorks Anthology*, 2008), présentées par William Durand dans [Object Calisthenics](https://williamdurand.fr/2013/06/03/object-calisthenics/) (2013). Elles poussent vers des objets qui font le travail eux-mêmes plutôt que des données qu'on manipule de l'extérieur : c'est la loi de Déméter (« ne parle qu'à tes voisins ») et le *tell, don't ask* appliqués au quotidien.

**Ce n'est pas une loi.** On s'y réfère pour concevoir et pour relire : une règle enfreinte est une question à se poser (« quel concept manque ? »), pas une erreur à corriger coûte que coûte. Écarter une règle est permis quand la contrainte coûte plus qu'elle n'apporte ; on dit alors pourquoi, en une ligne, dans la revue ou la PR (jamais en commentaire de code qui rappelle la règle).

**Où elles s'appliquent :** pleinement dans `domain` (agrégats, value objects) et dans les use cases. Aux frontières (vues `*View`, controllers, mappers jOOQ), traduire un objet en données est leur rôle même : les règles 5 et 9 n'y comptent pas (`item.price.amount.cents` dans une vue est normal).

## Les 9 règles

Chaque règle a un exemple générique (avant / après), puis ce qu'elle donne ou donnerait dans la caisse buvette (✅ suivi, ❌ à éviter, 🔎 à surveiller).

### 1. Un seul niveau d'indentation par méthode

Une méthode qui imbrique des `if` et des boucles fait plusieurs choses : on extrait chaque niveau dans une méthode nommée.

```kotlin
// Avant : trois niveaux
fun total(orders: List<Order>): Money {
    var sum = Money.ZERO
    for (order in orders) {
        if (order.isPaid()) {
            for (line in order.lines) sum += line.amount
        }
    }
    return sum
}
// Après : un niveau par méthode
fun total(orders: List<Order>): Money = orders.filter(Order::isPaid).fold(Money.ZERO) { sum, order -> sum + order.total }
```

Dans la caisse buvette :

- ✅ `Menu.revise()` vérifie puis remplace, à plat : `ensureContains(id)`, `ensureNameIsFree(…)`, puis la copie. Chaque garde est une méthode nommée.
- 🔎 Un `forEach` qui contient un `if` qui contient un `throw` : la condition devient un prédicat nommé (`isSameNameAs`), la boucle un `any { … }`.

### 2. Pas de `else`

On sort tôt (garde qui lève un refus, `return`), ou on laisse le polymorphisme choisir.

```kotlin
// Avant
fun discount(customer: Customer): Percent {
    if (customer.isMember) { return Percent(10) } else { return Percent(0) }
}
// Après : sortie tôt, ou l'état décide (sealed interface)
sealed interface Customer { val discount: Percent }
object Member : Customer { override val discount = Percent(10) }
object Guest : Customer { override val discount = Percent(0) }
```

Dans la caisse buvette :

- ✅ `OpenStand.letInAVolunteer()` enchaîne des gardes qui lèvent `TooManyWrongAccessCodes` ou `WrongVolunteerAccessCode`, sans `else`.
- ✅ `StandRepository.getOpen()` laisse le type choisir : `when (stand) { is StandNotYetOpen -> throw EventNotOpen(); is OpenStand -> stand }`, exhaustif sur la `sealed interface`. Un `when` sur un état scellé est le polymorphisme de Kotlin, pas un `else` déguisé.
- ❌ `if (event.status == OPEN) … else …` : un statut en chaîne ou en booléen à la place d'un état typé.

### 3. Envelopper les primitives et les chaînes

Une valeur qui porte une règle devient un value object, avec `create()` qui la valide.

```kotlin
// Avant : quel Int est quoi ? qui vérifie qu'il est positif ?
fun book(roomNumber: Int, nights: Int, guests: Int)
// Après
fun book(room: RoomNumber, stay: Nights, guests: GuestCount)
@JvmInline value class Nights private constructor(val value: Int) {
    companion object {
        fun create(value: Int): Nights {
            if (value < 1) throw InvalidNights()
            return Nights(value)
        }
    }
}
```

Dans la caisse buvette :

- ✅ `Price` (> 0 €), `CupDeposit` (≥ 0 €), `Quantity` (≥ 1), `CupCount` (≥ 0), `VolunteerAccessCode` (4 à 6 chiffres), `MenuItemName`, `EventName`, `Money` (centimes, jamais de `Double`).
- ✅ Les primitives s'arrêtent à la frontière : un use case reçoit `UUID` et `Int` de l'API et les enveloppe aussitôt (`EventId(eventId)`, `CupCount.create(cups)`).
- ❌ Un `Int` de gobelets ou un `Long` de centimes qui circule dans le domaine.

### 4. Des collections de première classe

Une classe qui contient une collection ne contient rien d'autre, et porte les règles de cette collection.

```kotlin
// Avant : la règle « pas deux fois le même livre » est répétée partout où la liste est touchée
class Library(val books: MutableList<Book>, val name: String)
// Après : la collection a sa classe, et sa règle
class Shelf private constructor(private val books: List<Book>) {
    fun add(book: Book): Shelf {
        if (book in books) throw BookAlreadyOnShelf()
        return Shelf(books + book)
    }
}
```

Dans la caisse buvette :

- ✅ `Menu` enveloppe ses articles : ajout, modification, retrait, unicité des noms (`MenuItemNameAlreadyTaken`), ordre d'ajout, `itemFor(id)`. Personne ne manipule la `Map` de l'extérieur pour décider.
- 🔎 `Order.of()` parcourt `menu.items.keys` pour suivre l'ordre de la carte : c'est `Menu` qui devrait offrir ce parcours (« dans l'ordre de la carte »). À corriger la prochaine fois que `Order` change.

### 5. Un seul point par ligne (loi de Déméter)

On parle à ses voisins, pas aux voisins de ses voisins : on demande à l'objet de faire le calcul au lieu de lire ses valeurs pour le faire à sa place.

```kotlin
// Avant : on traverse trois objets pour décider à leur place
if (order.customer.address.country.code == "FR") applyFrenchVat()
// Après : on pose la question à son voisin
if (order.shipsToFrance()) applyFrenchVat()
```

Dans la caisse buvette :

- ✅ `OrderLine.amount = item.price * quantity` (`Price.times(Quantity)`) et `cupDepositTotal = cupDeposit * cups` (`CupDeposit.times(CupCount)`).
- ❌ `item.price.amount * quantity.value` : la ligne lit le montant du prix et la valeur de la quantité, puis calcule à leur place.
- Les chaînes de collection (`lines.fold(…)`) et les vues aux frontières ne comptent pas.

### 6. Ne pas abréger

Un nom trop long à écrire signale une classe ou une méthode qui en fait trop ; un nom abrégé cache le langage ubiquitaire.

```kotlin
// Avant
fun calcTtlAmt(ord: Ord, qty: Int): Long
// Après : si le nom complet est trop long, la méthode fait trop de choses
fun total(order: Order): Money
```

Dans la caisse buvette :

- ✅ `VolunteerAccessCode`, `letInAVolunteer`, `MAX_WRONG_CODES_PER_DEVICE`, `EventNotInPreparation` : les mots du glossaire, en entier.
- ❌ `qty`, `evt`, `accCode`, `cnt`. Exception admise : `tx` pour la transaction jOOQ, convention locale de l'infrastructure.

### 7. Garder les entités petites

Une classe de plus de 50 lignes, un paquet de plus de 10 fichiers : signe qu'un concept se cache dedans.

```kotlin
// Avant : un Customer de 400 lignes qui gère adresse, fidélité, paiement…
// Après : chaque responsabilité a son objet, Customer les assemble
class Customer(val id: CustomerId, val contact: Contact, val loyalty: LoyaltyAccount)
```

Dans la caisse buvette :

- ✅ Les value objects tiennent en quelques lignes (`Quantity`, `CupCount`, `VolunteerDevice`).
- ✅ Quand `OpenEvent` a commencé à servir l'organisateur et les bénévoles, ses méthodes de caisse sont parties dans l'agrégat `Stand` : la taille et les deux jeux d'actions étaient le signal.
- 🔎 `Event.kt` porte deux états d'une dizaine de champs chacun : à surveiller à chaque nouvel état.

### 8. Pas plus de deux variables d'instance

La règle la plus dure : elle force à regrouper les champs qui vont ensemble en un concept nommé. Dans un agrégat, on ne la vise pas au pied de la lettre, mais on cherche les groupes.

```kotlin
// Avant
class Person(val firstName: String, val lastName: String, val street: String, val city: String, val zip: String)
// Après : les champs qui vont ensemble forment un concept
class Person(val name: FullName, val address: Address)
```

Dans la caisse buvette :

- ✅ `Order` : des lignes, des gobelets et la consigne ; `OrderLine` : l'article, sa quantité.
- 🔎 `EventInPreparation` a neuf champs. Un regroupement n'a de valeur que s'il porte une règle : la configuration figée à l'ouverture (`menu`, `cupDeposit`) en est un candidat, à discuter quand un use case en aura besoin, pas avant (TDD minimal).

### 9. Pas de getters ni de setters

On dit à l'objet ce qu'on veut (*tell, don't ask*) au lieu de lire son état pour décider à sa place. En Kotlin, une propriété `val` publique est un getter : on la garde pour ce que la frontière doit afficher, pas pour décider dans le domaine.

```kotlin
// Avant : on lit l'état et on décide à la place de l'objet
if (account.balance >= amount) account.balance -= amount else throw InsufficientFunds()
// Après : on lui dit ce qu'on veut (tell, don't ask)
val debited = account.withdraw(amount) // lève InsufficientFunds, rend un nouveau compte
```

Dans la caisse buvette :

- ✅ `cupDeposit.lendsCups()`, `menu.isEmpty()`, `accessCode.isTypedAs(typed)`, `event.canOpenTheStand()`, `availableActions` : l'objet répond à une question métier.
- ❌ `if (cupDeposit.amount.cents > 0)` dans un use case ou un autre agrégat ; `accessCode.value == typed`. Aucun `var` ni setter : un changement rend un nouvel objet (`copy` privé derrière une méthode métier).

## Pour relire un diff

Pour chaque nouvelle méthode du domaine ou d'un use case, passer les 9 règles et noter, sans bloquer, celles qui sont enfreintes avec le concept qui manque peut-être (« `menu.items.keys` dans `Order` : `Menu` devrait offrir son ordre »). Ne demander une correction que quand elle rend le code plus clair dans la PR en cours ; sinon, une question de design pour plus tard.
