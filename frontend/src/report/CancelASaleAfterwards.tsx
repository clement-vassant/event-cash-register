import { useState } from 'react'
import type { ApiResponse } from '../api/http'
import { followLink, type Link } from '../api/links'
import type { ListedSaleView } from '../api/organizerApi'
import { codesOf } from '../menu/menuRefusals'
import { CancelASaleDialog, type Cancellation } from '../ui/CancelASaleDialog'
import { LinkButton } from '../ui/LinkButton'

// What the page tells in the sale once the API answered: the sale is then read again, except when it is not found.
export type CancellationAnswer = 'cancelled' | 'alreadyCancelled' | 'notFound'

type Answer = CancellationAnswer | 'sessionExpired' | 'unreachable'

function answerOf(response: ApiResponse): Answer {
  if (response.status === 204) return 'cancelled'
  // The API layer has already sent the organizer to the login page.
  if (response.status === 401) return 'sessionExpired'
  const codes = codesOf(response.body) ?? []
  if (response.status === 409 && codes.includes('SALE_ALREADY_CANCELLED')) return 'alreadyCancelled'
  if (response.status === 404 && codes.includes('SALE_NOT_FOUND')) return 'notFound'
  return 'unreachable'
}

type Props = { sale: ListedSaleView; onAnswered: (answer: CancellationAnswer) => void }

export function CancelASaleAfterwards({ sale, onAnswered }: Props) {
  const [cancellation, setCancellation] = useState<Cancellation>('closed')
  const link = sale._links.cancelASaleAfterwards

  async function cancel(link: Link) {
    setCancellation('cancelling')
    let answer: Answer
    try {
      answer = answerOf(await followLink(link))
    } catch {
      answer = 'unreachable'
    }
    if (answer === 'sessionExpired') return
    if (answer === 'unreachable') {
      setCancellation('unreachable')
      return
    }
    setCancellation('closed')
    onAnswered(answer)
  }

  return (
    <>
      <LinkButton variant="text" link={link} onFollow={() => setCancellation('asking')} sx={{ alignSelf: 'flex-end' }}>
        Annuler la vente
      </LinkButton>
      <CancelASaleDialog
        sale={sale}
        link={link}
        paidAt={sale.paidAt}
        layout="responsive"
        cancellation={cancellation}
        onConfirm={(confirmed) => void cancel(confirmed)}
        onKeep={() => setCancellation('closed')}
      />
    </>
  )
}
