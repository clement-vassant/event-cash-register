package com.massbath.eventcashregister.architecture

import com.massbath.eventcashregister.domain.error.DomainException
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventRepository
import com.tngtech.archunit.base.DescribedPredicate
import com.tngtech.archunit.base.DescribedPredicate.not
import com.tngtech.archunit.core.domain.JavaCall.Predicates.target
import com.tngtech.archunit.core.domain.JavaClass
import com.tngtech.archunit.core.domain.JavaClass.Predicates.assignableTo
import com.tngtech.archunit.core.domain.JavaClass.Predicates.equivalentTo
import com.tngtech.archunit.core.domain.JavaClass.Predicates.implement
import com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage
import com.tngtech.archunit.core.domain.JavaMethod
import com.tngtech.archunit.core.domain.JavaMethodCall
import com.tngtech.archunit.core.domain.properties.CanBeAnnotated.Predicates.annotatedWith
import com.tngtech.archunit.core.domain.properties.HasName.Predicates.nameMatching
import com.tngtech.archunit.core.domain.properties.HasOwner.Predicates.With.owner
import com.tngtech.archunit.core.importer.ImportOption
import com.tngtech.archunit.junit.AnalyzeClasses
import com.tngtech.archunit.junit.ArchTest
import com.tngtech.archunit.lang.ArchCondition
import com.tngtech.archunit.lang.ArchRule
import com.tngtech.archunit.lang.ConditionEvents
import com.tngtech.archunit.lang.SimpleConditionEvent
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.methods
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses
import org.jmolecules.architecture.hexagonal.PrimaryPort
import org.jmolecules.architecture.hexagonal.SecondaryPort
import org.jmolecules.archunit.JMoleculesArchitectureRules
import org.jmolecules.archunit.JMoleculesDddRules
import org.jmolecules.ddd.annotation.AggregateRoot
import org.jmolecules.ddd.annotation.Repository
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID
import kotlin.reflect.KClass
import kotlin.reflect.KType
import kotlin.reflect.full.declaredMemberFunctions
import kotlin.reflect.full.isSubclassOf
import kotlin.reflect.full.primaryConstructor
import kotlin.reflect.full.valueParameters

private const val NULLABLE = "org.jetbrains.annotations.Nullable"

/** A use case and its request take identifiers, amounts and grouped data as domain types: never a UUID, an Int, a Long or a collection. */
private val receiveDomainTypesRatherThanPrimitives: ArchCondition<JavaClass> =
    object : ArchCondition<JavaClass>("receive identifiers, amounts and grouped data as domain types") {
        override fun check(
            item: JavaClass,
            events: ConditionEvents,
        ) {
            inputsOf(item.reflect().kotlin)
                .filter { (_, type) -> type.isPrimitive() }
                .forEach { (name, type) -> events.add(SimpleConditionEvent.violated(item, "${item.simpleName} receives $name as $type")) }
        }
    }

// Kotlin reflection, not the bytecode: a value class such as EventId compiles down to the UUID it wraps.
private fun inputsOf(kClass: KClass<*>): List<Pair<String, KType>> {
    val parameters =
        if (kClass.simpleName.orEmpty().endsWith("Request")) {
            kClass.primaryConstructor?.parameters.orEmpty()
        } else {
            kClass.declaredMemberFunctions.filter { it.name == "invoke" }.flatMap { it.valueParameters }
        }
    return parameters.map { it.name.orEmpty() to it.type }
}

private fun KType.isPrimitive(): Boolean {
    val kClass = classifier as? KClass<*> ?: return false
    if (kClass in setOf(UUID::class, Int::class, Long::class)) return true
    return kClass.isSubclassOf(Map::class) || kClass.isSubclassOf(Collection::class)
}

/** The aggregate rebuilds itself: a hydrate() per state would leave the choice of the state to whoever reads the row. */
private val rebuildTheWholeAggregate: ArchCondition<JavaMethod> =
    object : ArchCondition<JavaMethod>("rebuild the aggregate, in whichever state was stored") {
        override fun check(
            item: JavaMethod,
            events: ConditionEvents,
        ) {
            val rebuilt = item.rawReturnType
            (rebuilt.allRawInterfaces + rebuilt.allRawSuperclasses)
                .filter { it.isAnnotatedWith(AggregateRoot::class.java) }
                .forEach { aggregate ->
                    val message = "${item.fullName} rebuilds ${rebuilt.simpleName}, one state of ${aggregate.simpleName}"
                    events.add(SimpleConditionEvent.violated(item, message))
                }
        }
    }

private const val PERSISTENCE = "..infrastructure.persistence.."

/**
 * What a persistence adapter may call on the domain, to write an object down and to rebuild it; a constructor is no method call.
 * Anything else is a behaviour of the model, such as `sale.replayedBy(payment)`: asking for it is deciding.
 */
private val READS_AND_REBUILDS =
    listOf(
        // A property read to write it down (`sale.paidAt`, `event.version`); the suffix is Kotlin's mangling around value classes.
        "get[A-Z]\\w*(-\\w+)?",
        // Rebuilds a stored object without validating it again.
        "hydrate(-\\w+)?",
        // An enum written down as its name and read back from it.
        "name|valueOf",
        // A stored amount of cents read back as Money, which has no hydrate().
        "ofCents(-\\w+)?",
        // The stand, a reading of the stored event: Stand.of(event). The internal factory of one state (PaidSale.of, which Kotlin
        // compiles to `of-…$module`) is not this name: the state read back is chosen by the hydrate() of the aggregate.
        "of",
        // What Kotlin compiles a value class into: wrapping an id read from a row, unwrapping it, and comparing two ids to look a row up.
        "(constructor|box|unbox|equals|hashCode|toString)-impl0?",
    ).joinToString("|")

// A call to a port is the adapter calling its own interface (the default getXxx, a test double wrapping another repository).
private val aBehaviourOfTheDomain: DescribedPredicate<JavaMethodCall> =
    object : DescribedPredicate<JavaMethodCall>("a behaviour of the domain model") {
        override fun test(call: JavaMethodCall): Boolean =
            resideInAPackage("..domain..").test(call.targetOwner) &&
                !call.targetOwner.isAnnotatedWith(SecondaryPort::class.java) &&
                !call.name.matches(Regex(READS_AND_REBUILDS))
    }

/** A refusal is decided by an aggregate, at the request of a use case: storage only sees that the row changed since it was read. */
internal fun refuseNothingButAStaleVersion(adapters: DescribedPredicate<JavaClass>): ArchRule =
    noClasses()
        .that(adapters)
        .should()
        .dependOnClassesThat(resideInAPackage("..domain.error..").and(not(equivalentTo(EventChangedMeanwhile::class.java))))
        .because("a repository persists and reads back: only the optimistic lock (EventChangedMeanwhile) is refused from storage")

internal fun askTheDomainForNoDecision(adapters: DescribedPredicate<JavaClass>): ArchRule =
    noClasses()
        .that(adapters)
        .should()
        .callMethodWhere(aBehaviourOfTheDomain)
        .because("a repository persists and reads back: the use case asks the aggregate, then saves what it answers")

@AnalyzeClasses(
    packages = ["com.massbath.eventcashregister"],
    importOptions = [ImportOption.DoNotIncludeTests::class],
)
class ArchitectureTest {
    @ArchTest
    val domainDoesNotDependOnAnyFramework: ArchRule =
        noClasses()
            .that()
            .resideInAPackage("..domain..")
            .should()
            .dependOnClassesThat()
            .resideInAnyPackage("org.springframework..", "org.jooq..", "jakarta..", "tools.jackson..")
            .allowEmptyShould(true)

    @ArchTest
    val domainDoesNotDependOnApplicationOrInfrastructure: ArchRule =
        noClasses()
            .that()
            .resideInAPackage("..domain..")
            .should()
            .dependOnClassesThat()
            .resideInAnyPackage("..application..", "..infrastructure..")
            .allowEmptyShould(true)

    @ArchTest
    val applicationDoesNotDependOnInfrastructure: ArchRule =
        noClasses()
            .that()
            .resideInAPackage("..application..")
            .should()
            .dependOnClassesThat()
            .resideInAnyPackage("..infrastructure..", "org.springframework..", "org.jooq..")
            .allowEmptyShould(true)

    // Preparation and checkout share the domain (the event and its stand), never each other's use cases or views.
    @ArchTest
    val checkoutDoesNotDependOnPreparation: ArchRule =
        noClasses()
            .that()
            .resideInAPackage("..application.checkout..")
            .should()
            .dependOnClassesThat()
            .resideInAPackage("..application.preparation..")
            .because("the cash register of the volunteers and the preparation of the organizer are two contexts")

    @ArchTest
    val checkoutWorksOnTheStandNotTheEvent: ArchRule =
        noClasses()
            .that()
            .resideInAPackage("..application.checkout..")
            .should()
            .dependOnClassesThat(assignableTo(Event::class.java).or(assignableTo(EventRepository::class.java)))
            .because("the volunteers work on the stand: the event is the configuration of the organizer")

    @ArchTest
    val preparationDoesNotDependOnCheckout: ArchRule =
        noClasses()
            .that()
            .resideInAPackage("..application.preparation..")
            .should()
            .dependOnClassesThat()
            .resideInAPackage("..application.checkout..")
            .because("the cash register of the volunteers and the preparation of the organizer are two contexts")

    // hydrate() skips validation: only reloading from the database may use it, never a use case or an API adapter.
    // The optional suffix covers Kotlin's name mangling of functions taking value classes.
    @ArchTest
    val hydrateIsOnlyCalledToReloadFromTheDatabase: ArchRule =
        noClasses()
            .that()
            .resideOutsideOfPackages("..domain..", "..infrastructure.persistence..")
            .should()
            .callMethodWhere(target(nameMatching("hydrate(-.+)?")))
            .because("hydrate() rebuilds a stored object without validation, create() or a factory is the way in")

    @ArchTest
    val hydrateOfAnAggregateChoosesTheStateReadBack: ArchRule =
        methods()
            .that()
            .haveNameMatching("hydrate(-.+)?")
            .and()
            .areDeclaredInClassesThat()
            .resideInAPackage("..domain..")
            .should(rebuildTheWholeAggregate)
            .because("the state read back is chosen by the domain, whatever the adapter that stores it")

    // Kotlin's internal is no wall in a single module: it compiles to a public method whose name ends with `$<module>`.
    @ArchTest
    val internalsOfTheDomainStayInTheDomain: ArchRule =
        noClasses()
            .that()
            .resideOutsideOfPackage("..domain..")
            .should()
            .callMethodWhere(target(nameMatching(".+\\$.+")).and(target(owner(resideInAPackage("..domain..")))))
            .because("an internal factory of one state (OpenEvent.of, PaidSale.of) skips the guards of the aggregate")

    // Strings stay allowed: the domain checks a form's names and codes together, with checkAll.
    @ArchTest
    val useCasesReceiveDomainTypesRatherThanPrimitives: ArchRule =
        classes()
            .that()
            .resideInAPackage("..application..")
            .and()
            .areAnnotatedWith(PrimaryPort::class.java)
            .or()
            .haveSimpleNameEndingWith("Request")
            .should(receiveDomainTypesRatherThanPrimitives)
            .because("two UUIDs mix up, two types do not: the controller wraps what it receives into the concepts of the domain")

    @ArchTest
    val refusalsAreDeclaredByTheDomain: ArchRule =
        classes()
            .that()
            .areAssignableTo(DomainException::class.java)
            .should()
            .resideInAPackage("..domain.error..")
            .because("a refusal is a business concept, and the API answers it by its category alone")

    // Kotlin marks the nullability of a return type with these annotations in the bytecode, which ArchUnit reads.
    @ArchTest
    val repositoryFindsMayComeBackEmpty: ArchRule =
        methods()
            .that()
            .areDeclaredInClassesThat()
            .areAnnotatedWith(Repository::class.java)
            .and()
            .haveNameStartingWith("find")
            .should()
            .beAnnotatedWith(NULLABLE)
            .because("a find may come back empty, and its caller decides what that means")
            .allowEmptyShould(true)

    @ArchTest
    val repositoryGetsNeverComeBackEmpty: ArchRule =
        methods()
            .that()
            .areDeclaredInClassesThat()
            .areAnnotatedWith(Repository::class.java)
            .and()
            .haveNameStartingWith("get")
            .should()
            .notBeAnnotatedWith(NULLABLE)
            .because("a get that finds nothing throws a NotFoundException instead")
            .allowEmptyShould(true)

    @ArchTest
    val persistenceRefusesNothingButAStaleVersion: ArchRule = refuseNothingButAStaleVersion(resideInAPackage(PERSISTENCE))

    @ArchTest
    val persistenceAsksTheDomainForNoDecision: ArchRule = askTheDomainForNoDecision(resideInAPackage(PERSISTENCE))

    @ArchTest
    val queryServicesReadViewsWithoutLoadingAggregates: ArchRule =
        noClasses()
            .that()
            .haveSimpleNameEndingWith("QueryService")
            .should()
            .dependOnClassesThat()
            .areAnnotatedWith(AggregateRoot::class.java)
            .because("a list reads its summaries straight from storage: only a view that carries actions loads its aggregate")

    // springdoc reads the status of an answer from @ResponseStatus only: without it, the API description announces 200,
    // whatever the ResponseEntity sends (204 No Content, 201 Created) or Spring answers to a method without a body.
    @ArchTest
    val controllersDeclareTheStatusTheyAnswer: ArchRule =
        methods()
            .that()
            .areDeclaredInClassesThat()
            .areAnnotatedWith(RestController::class.java)
            .and()
            .haveRawReturnType(Void.TYPE)
            .or()
            .areDeclaredInClassesThat()
            .areAnnotatedWith(RestController::class.java)
            .and()
            .haveRawReturnType(ResponseEntity::class.java)
            .should()
            .beAnnotatedWith(ResponseStatus::class.java)
            .because("the API description, and the types the front generates from it, announce the status the API answers")

    @ArchTest
    val hateoasLinksAreOnlyBuiltByTheApi: ArchRule =
        classes()
            .that()
            .resideInAPackage("..infrastructure.api.hateoas..")
            .should()
            .onlyHaveDependentClassesThat()
            .resideInAPackage("..infrastructure.api..")
            .because("links and URLs belong to the web adapter: the domain and the use cases only know the available actions")

    @ArchTest
    val codeFollowsHexagonalArchitecture: ArchRule = JMoleculesArchitectureRules.ensureHexagonal()

    @ArchTest
    val codeFollowsDddBuildingBlocks: ArchRule = JMoleculesDddRules.all()
}

/** The in-memory adapters of the tests stand for the real ones: they decide no more than them. */
@AnalyzeClasses(packages = ["com.massbath.eventcashregister"])
class InMemoryAdaptersArchitectureTest {
    private val adaptersOfTheTests: DescribedPredicate<JavaClass> =
        resideInAPackage(PERSISTENCE).and(implement(annotatedWith(SecondaryPort::class.java)))

    @ArchTest
    val inMemoryAdaptersRefuseNothingButAStaleVersion: ArchRule = refuseNothingButAStaleVersion(adaptersOfTheTests)

    @ArchTest
    val inMemoryAdaptersAskTheDomainForNoDecision: ArchRule = askTheDomainForNoDecision(adaptersOfTheTests)
}
