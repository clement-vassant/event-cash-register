package com.massbath.eventcashregister.domain.event

// Composing the menu comes with UC2: until then a menu can only be empty.
class Menu private constructor() {
    fun isEmpty(): Boolean = true

    override fun equals(other: Any?): Boolean = other is Menu

    override fun hashCode(): Int = 0

    override fun toString(): String = "Menu(empty)"

    companion object {
        fun empty(): Menu = Menu()
    }
}
