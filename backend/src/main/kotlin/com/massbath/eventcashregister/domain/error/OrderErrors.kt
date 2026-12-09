package com.massbath.eventcashregister.domain.error

class InvalidQuantity : RejectedException("An item of an order counts at least 1.")

class InvalidCupCount : RejectedException("The number of cups of an order cannot be negative.")

class StandLendsNoCups : RejectedException("The stand lends no cups.")

class StandTakesNoCardPayments : RejectedException("The stand has no payment terminal: it takes no card payments.")
