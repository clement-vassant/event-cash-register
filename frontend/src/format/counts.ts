const plural = new Intl.PluralRules('fr-FR')

// 1 → "1 gobelet", 2 → "2 gobelets": French puts 0 and 1 in the singular.
export function countOf(count: number, one: string, other: string): string {
  return `${count} ${plural.select(count) === 'one' ? one : other}`
}
