---
name: object-calisthenics
description: Les 9 règles d'object calisthenics, avec un exemple avant / après pour chacune. À relire pour concevoir un agrégat, un value object ou un use case du domaine, et pour relire un diff du domaine ; c'est un guide de conception, pas une loi à appliquer à tout prix.
---

# Object calisthenics

Neuf contraintes de Jeff Bay (*The ThoughtWorks Anthology*, 2008), présentées par William Durand dans [Object Calisthenics](https://williamdurand.fr/2013/06/03/object-calisthenics/) (2013). Elles poussent vers des objets qui font le travail eux-mêmes plutôt que des données qu'on manipule de l'extérieur : c'est la loi de Déméter (« ne parle qu'à tes voisins ») et le *tell, don't ask* appliqués au quotidien.

**Ce n'est pas une loi.** On s'y réfère pour concevoir et pour relire : une règle enfreinte est une question à se poser (« quel concept manque ? »), pas une erreur à corriger coûte que coûte. Écarter une règle est permis quand la contrainte coûte plus qu'elle n'apporte ; on dit alors pourquoi, en une ligne, dans la revue ou la PR (jamais en commentaire de code qui rappelle la règle).

**Où elles s'appliquent :** pleinement dans `domain` (agrégats, value objects) et dans les use cases. Aux frontières (vues `*View`, controllers, mappers jOOQ), traduire un objet en données est leur rôle même : les règles 5 et 9 n'y comptent pas.

## Les 9 règles

Chaque règle a un exemple inventé, avant / après.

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

Un identifiant s'enveloppe aussi, même sans règle à valider : deux `UUID` se confondent, deux types non. Il est enveloppé dès l'entrée (l'adaptateur qui reçoit la requête), pour que les use cases et leurs `…Request` ne voient jamais l'identifiant nu.

```kotlin
// Avant : rien n'empêche d'inverser les deux arguments
fun cancel(bookingId: UUID, guestId: UUID)
// Après : l'inversion ne compile plus
fun cancel(booking: BookingId, guest: GuestId)
@JvmInline value class BookingId(val value: UUID)
```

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

### 5. Un seul point par ligne (loi de Déméter)

On parle à ses voisins, pas aux voisins de ses voisins : on demande à l'objet de faire le calcul au lieu de lire ses valeurs pour le faire à sa place.

```kotlin
// Avant : on traverse trois objets pour décider à leur place
if (order.customer.address.country.code == "FR") applyFrenchVat()
// Après : on pose la question à son voisin
if (order.shipsToFrance()) applyFrenchVat()
```

### 6. Ne pas abréger

Un nom trop long à écrire signale une classe ou une méthode qui en fait trop ; un nom abrégé cache le langage ubiquitaire.

```kotlin
// Avant
fun calcTtlAmt(ord: Ord, qty: Int): Long
// Après : si le nom complet est trop long, la méthode fait trop de choses
fun total(order: Order): Money
```

### 7. Garder les entités petites

Une classe de plus de 50 lignes, un paquet de plus de 10 fichiers : signe qu'un concept se cache dedans.

```kotlin
// Avant : un Customer de 400 lignes qui gère adresse, fidélité, paiement…
// Après : chaque responsabilité a son objet, Customer les assemble
class Customer(val id: CustomerId, val contact: Contact, val loyalty: LoyaltyAccount)
```

### 8. Pas plus de deux variables d'instance

La règle la plus dure : elle force à regrouper les champs qui vont ensemble en un concept nommé. Dans un agrégat, on ne la vise pas au pied de la lettre, mais on cherche les groupes.

```kotlin
// Avant
class Person(val firstName: String, val lastName: String, val street: String, val city: String, val zip: String)
// Après : les champs qui vont ensemble forment un concept
class Person(val name: FullName, val address: Address)
```

### 9. Pas de getters ni de setters

On dit à l'objet ce qu'on veut (*tell, don't ask*) au lieu de lire son état pour décider à sa place. En Kotlin, une propriété `val` publique est un getter : on la garde pour ce que la frontière doit afficher, pas pour décider dans le domaine.

```kotlin
// Avant : on lit l'état et on décide à la place de l'objet
if (account.balance >= amount) account.balance -= amount else throw InsufficientFunds()
// Après : on lui dit ce qu'on veut (tell, don't ask)
val debited = account.withdraw(amount) // lève InsufficientFunds, rend un nouveau compte
```

## Pour relire un diff

Pour chaque nouvelle méthode du domaine ou d'un use case, passer les 9 règles et noter, sans bloquer, celles qui sont enfreintes avec le concept qui manque peut-être (« la commande parcourt les clés de la carte : la carte devrait offrir son ordre »). Ne demander une correction que quand elle rend le code plus clair dans la PR en cours ; sinon, une question de design pour plus tard.
