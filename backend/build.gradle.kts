import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    kotlin("jvm") version "2.3.21"
    kotlin("plugin.spring") version "2.3.21"
    id("org.springframework.boot") version "4.1.3"
    id("io.spring.dependency-management") version "1.1.7"
    id("org.jooq.jooq-codegen-gradle") version "3.21.9"
    id("org.jlleitschuh.gradle.ktlint") version "14.2.0"
    id("org.springdoc.openapi-gradle-plugin") version "2.1.0"
}

group = "com.massbath"
version = "0.0.1-SNAPSHOT"

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(21)
    }
}

repositories {
    mavenCentral()
}

val jmoleculesVersion = "2025.0.3"
val archunitVersion = "1.5.1"
val jooqVersion = "3.21.9"
val springdocVersion = "3.2.1"
val bucket4jVersion = "8.23.0"

dependencyManagement {
    imports {
        mavenBom("org.jmolecules:jmolecules-bom:$jmoleculesVersion")
    }
}

dependencies {
    implementation("org.springframework.boot:spring-boot-starter-web")
    implementation("org.springframework.boot:spring-boot-starter-security")
    implementation("org.springframework.boot:spring-boot-starter-security-oauth2-resource-server")
    implementation("org.springframework.boot:spring-boot-starter-actuator")
    implementation("org.springframework.boot:spring-boot-starter-jooq")
    implementation("org.springframework.boot:spring-boot-starter-flyway")
    implementation("org.flywaydb:flyway-database-postgresql")
    implementation("org.jetbrains.kotlin:kotlin-reflect")
    implementation("tools.jackson.module:jackson-module-kotlin")
    implementation("org.springdoc:springdoc-openapi-starter-webmvc-api:$springdocVersion")
    implementation("org.jmolecules:jmolecules-ddd")
    implementation("org.jmolecules:jmolecules-hexagonal-architecture")
    implementation("com.bucket4j:bucket4j_jdk17-core:$bucket4jVersion")
    implementation("com.github.ben-manes.caffeine:caffeine")
    runtimeOnly("org.postgresql:postgresql")

    jooqCodegen("org.jooq:jooq-meta-extensions:$jooqVersion")

    testImplementation("org.springframework.boot:spring-boot-starter-test")
    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testImplementation("org.springframework.boot:spring-boot-testcontainers")
    testImplementation("org.testcontainers:testcontainers-junit-jupiter")
    testImplementation("org.testcontainers:testcontainers-postgresql")
    testImplementation("org.jetbrains.kotlin:kotlin-test-junit5")
    testImplementation("com.tngtech.archunit:archunit-junit5:$archunitVersion")
    testImplementation("org.jmolecules.integrations:jmolecules-archunit")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

kotlin {
    compilerOptions {
        freeCompilerArgs.addAll("-Xjsr305=strict")
        jvmTarget = JvmTarget.JVM_21
    }
}

jooq {
    configuration {
        generator {
            database {
                name = "org.jooq.meta.extensions.ddl.DDLDatabase"
                properties {
                    property {
                        key = "scripts"
                        value = "src/main/resources/db/migration/*.sql"
                    }
                    property {
                        key = "sort"
                        value = "flyway"
                    }
                    property {
                        key = "defaultNameCase"
                        value = "lower"
                    }
                    // Lets a migration hide PostgreSQL-only statements (such as an index on an expression) from the codegen parser.
                    property {
                        key = "parseIgnoreComments"
                        value = "true"
                    }
                }
            }
            target {
                packageName = "com.massbath.eventcashregister.infrastructure.persistence.jooq"
                directory = "build/generated-sources/jooq"
            }
        }
    }
}

sourceSets {
    main {
        java {
            srcDir("build/generated-sources/jooq")
        }
    }
}

listOf("compileKotlin", "compileJava").forEach {
    tasks.named(it) { dependsOn("jooqCodegen") }
}

// The API description the front generates its types from: the application starts without a database
// (profile openapi), serves its description, and the plugin writes it to docs/openapi.json.
openApi {
    apiDocsUrl = "http://localhost:8089/v3/api-docs"
    outputDir = layout.projectDirectory.dir("../docs")
    outputFileName = "openapi.json"
    customBootRun {
        args = listOf("--spring.profiles.active=openapi")
    }
}

tasks.withType<Test> {
    useJUnitPlatform()
}

ktlint {
    filter {
        exclude { it.file.path.contains("generated-sources") }
    }
}

tasks.matching { it.name.startsWith("runKtlint") }.configureEach {
    dependsOn("jooqCodegen")
}
