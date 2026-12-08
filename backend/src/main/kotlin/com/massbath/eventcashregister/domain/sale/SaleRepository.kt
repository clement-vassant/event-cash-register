package com.massbath.eventcashregister.domain.sale

import org.jmolecules.architecture.hexagonal.SecondaryPort
import org.jmolecules.ddd.annotation.Repository

@Repository
@SecondaryPort
interface SaleRepository {
    /**
     * Records [sale] once: saving again the same payment under its id changes nothing and keeps the time it was first paid at,
     * even when both saves run at once; saving another payment under an id already recorded throws SaleAlreadyRecorded.
     */
    fun save(sale: Sale)
}
