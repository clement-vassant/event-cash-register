const fullDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full' })

// "2027-06-14" → "lundi 14 juin 2027", read as a calendar day so that no time zone shifts it.
export function formatIsoDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  return fullDate.format(new Date(year, month - 1, day))
}
