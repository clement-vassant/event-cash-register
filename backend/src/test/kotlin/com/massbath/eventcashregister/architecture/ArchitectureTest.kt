package com.massbath.eventcashregister.architecture

import com.massbath.eventcashregister.domain.error.DomainException
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventRepository
import com.tngtech.archunit.core.domain.JavaClass.Predicates.assignableTo
import com.tngtech.archunit.core.domain.JavaCall.Predicates.target
import com.tngtech.archunit.core.domain.properties.HasName.Predicates.nameMatching
import com.tngtech.archunit.core.importer.ImportOption
import com.tngtech.archunit.junit.AnalyzeClasses
import com.tngtech.archunit.junit.ArchTest
import com.tngtech.archunit.lang.ArchRule
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.methods
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses
import org.jmolecules.archunit.JMoleculesArchitectureRules
import org.jmolecules.archunit.JMoleculesDddRules
import org.jmolecules.ddd.annotation.AggregateRoot
import org.jmolecules.ddd.annotation.Repository

private const val NULLABLE = "org.jetbrains.annotations.Nullable"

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
    val queryServicesReadViewsWithoutLoadingAggregates: ArchRule =
        noClasses()
            .that()
            .haveSimpleNameEndingWith("QueryService")
            .should()
            .dependOnClassesThat()
            .areAnnotatedWith(AggregateRoot::class.java)
            .because("a list reads its views straight from storage: only a view that carries actions loads its aggregate")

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
