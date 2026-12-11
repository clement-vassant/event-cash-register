const fullDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full' })
const shortDate = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const hoursAndMinutes = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

// "2027-06-14" → "lundi 14 juin 2027", read as a calendar day so that no time zone shifts it.
export function formatIsoDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  return fullDate.format(new Date(year, month - 1, day))
}

// An instant → "dimanche 13 juin 2027", the day it falls on in the time zone of the device.
export function formatDay(instant: Date): string {
  return fullDate.format(instant)
}

// An instant → "13/06/2027 à 23:10", in the time zone of the device.
export function formatDateTime(isoInstant: string): string {
  const instant = new Date(isoInstant)
  return `${shortDate.format(instant)} à ${formatTime(instant)}`
}

// → "22:47", in the time zone of the device.
export function formatTime(instant: Date): string {
  return hoursAndMinutes.format(instant)
}

// → "9 h", "15 h": the hour an instant falls in, in the time zone of the device, written as in French.
export function formatHour(instant: Date): string {
  return `${instant.getHours()} h`
}
