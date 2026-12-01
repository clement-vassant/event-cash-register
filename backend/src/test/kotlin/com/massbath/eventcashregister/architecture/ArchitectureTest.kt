package com.massbath.eventcashregister.architecture

import com.tngtech.archunit.core.importer.ImportOption
import com.tngtech.archunit.junit.AnalyzeClasses
import com.tngtech.archunit.junit.ArchTest
import com.tngtech.archunit.lang.ArchRule
import com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses
import org.jmolecules.archunit.JMoleculesArchitectureRules
import org.jmolecules.archunit.JMoleculesDddRules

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

    @ArchTest
    val codeFollowsHexagonalArchitecture: ArchRule = JMoleculesArchitectureRules.ensureHexagonal()

    @ArchTest
    val codeFollowsDddBuildingBlocks: ArchRule = JMoleculesDddRules.all()
}
