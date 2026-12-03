package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.raise.either
import arrow.core.raise.ensure
import com.massbath.eventcashregister.domain.error.EmptyMenuItemName
import com.massbath.eventcashregister.domain.error.MenuItemInputError
import com.massbath.eventcashregister.domain.error.MenuItemNameTooLong
import org.jmolecules.ddd.annotation.ValueObject
import java.text.Normalizer
import java.util.Locale

@ValueObject
@JvmInline
value class MenuItemName private constructor(
    val value: String,
) {
    // Volunteers type fast: "Cola 33 cl" and "cola  33 cl" are the same item, but "Crepe" and "Crêpe" are not.
    fun isSameNameAs(other: MenuItemName): Boolean = value.lowercase(Locale.ROOT) == other.value.lowercase(Locale.ROOT)

    companion object {
        const val MAX_LENGTH = 40

        private val SPACES = Regex("\\s+")

        fun create(value: String): Either<MenuItemInputError, MenuItemName> =
            either {
                // NFC first, so that a name typed with a combining accent compares equal to its precomposed form.
                val normalized = Normalizer.normalize(value, Normalizer.Form.NFC).trim().replace(SPACES, " ")
                ensure(normalized.isNotEmpty()) { EmptyMenuItemName }
                ensure(normalized.codePointCount(0, normalized.length) <= MAX_LENGTH) { MenuItemNameTooLong }
                MenuItemName(normalized)
            }

        fun hydrate(value: String): MenuItemName = MenuItemName(value)
    }
}
