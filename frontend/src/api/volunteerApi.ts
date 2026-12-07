import { request } from './http'
import { volunteerDevice } from '../cashRegister/volunteerSession'

export type CashRegisterItemView = { id: string; name: string; priceCents: number }

export type CashRegisterView = { eventName: string; menu: CashRegisterItemView[] }

// Entry points: the volunteer only knows the event id of the QR code, so the front builds both addresses.
const cashRegisterPath = (eventId: string) => `/api/cash-registers/${encodeURIComponent(eventId)}`

export const volunteerApi = {
  enterTheCashRegister: (eventId: string, accessCode: string) =>
    request(
      'POST',
      `${cashRegisterPath(eventId)}/session`,
      { accessCode, deviceId: volunteerDevice() },
      { authenticated: false },
    ),
  showTheCashRegister: (eventId: string, token: string) =>
    request('GET', cashRegisterPath(eventId), undefined, { bearer: token }),
}
