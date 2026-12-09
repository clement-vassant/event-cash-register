import LockOutlined from '@mui/icons-material/LockOutlined'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import type { ApiResponse } from '../api/http'
import { followLink, type Link } from '../api/links'
import type { CupDepositBody, EventView, MenuItemBody } from '../api/organizerApi'
import { cupDepositRefusalOf, cupLendingRefusalOf } from './cupDepositRefusals'
import { CupDepositRow } from './CupDepositRow'
import type { CupDepositOutcome } from './CupDepositForm'
import { MenuItemForm, type SubmitOutcome } from './MenuItemForm'
import { MenuItemRow, type RowMode } from './MenuItemRow'
import { refusalOf, type SharedRefusal } from './menuRefusals'
import { Banner } from '../ui/Banner'
import { visuallyHidden } from '../ui/visuallyHidden'
import { SETTINGS_FROZEN } from '../stand/settingsFrozen'

export type ReloadOutcome = { kind: 'reloaded'; event: EventView } | { kind: 'failed' } | { kind: 'handled' }

const ITEM_GONE = "Cet article n'est plus sur la carte."
const RELOAD_FAILED = 'Impossible de recharger la carte. Rechargez la page.'
const MENU_CHANGED_MEANWHILE = 'La carte a été modifiée entre-temps. Vérifiez-la puis recommencez.'
const EVENT_CHANGED_MEANWHILE = "L'événement a été modifié entre-temps. Vérifiez-le puis recommencez."
const CUP_DEPOSIT_SAVED = 'Consigne gobelet enregistrée.'
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'
const EDIT_CUP_DEPOSIT = '[data-focus="edit-cup-deposit"]'
const CUP_LENDING_SWITCH = '#cup-lending-switch'
const CUP_DEPOSIT_LINE = '[data-focus="cup-deposit-line"]'

// The open row keeps the link it was opened with, the one its submission follows.
// A row only submits while it is open: it is, as long as it shows its form or its confirmation.
const NOT_OPEN = { kind: 'handledElsewhere' } as const

type OpenRow =
  | { target: 'item'; id: string; mode: Exclude<RowMode, 'idle'>; link: Link }
  | { target: 'cupDeposit'; link: Link }
  | null

// What a write refusal is to the section: handled here for every write, or told back to the form that sent it.
type Classified<Local> = SharedRefusal | { kind: 'local'; refusal: Local }
type Settled<Local> = { kind: 'saved' } | { kind: 'serverUnreachable' } | { kind: 'handledElsewhere' } | Local
// The first of the selectors that is on the page takes the focus: an action may be gone once the event is read again.
type FocusTarget = { selectors: string[] } | null

type Props = {
  event: EventView
  reload: (self: Link) => Promise<ReloadOutcome>
}

export function MenuSection({ event, reload }: Props) {
  const [openRow, setOpenRow] = useState<OpenRow>(null)
  const [announcement, setAnnouncement] = useState('')
  const [regionAlert, setRegionAlert] = useState<string | null>(null)
  const [focusTarget, setFocusTarget] = useState<FocusTarget>(null)
  const [cupLendingPending, setCupLendingPending] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (focusTarget === null) return
    for (const selector of focusTarget.selectors) {
      const target = sectionRef.current?.querySelector<HTMLElement>(selector)
      if (target != null) {
        target.focus()
        return
      }
    }
  }, [focusTarget])

  function focus(...selectors: string[]) {
    setFocusTarget({ selectors })
  }

  function startAction() {
    setAnnouncement('')
    setRegionAlert(null)
  }

  async function settle<Local>(
    write: () => Promise<ApiResponse>,
    onSaved: (reloaded: EventView | null) => void,
    classify: (response: ApiResponse) => Classified<Local>,
    changedMeanwhile: string,
  ): Promise<Settled<Local>> {
    startAction()
    let response: ApiResponse
    try {
      response = await write()
    } catch {
      return { kind: 'serverUnreachable' }
    }
    if (response.status >= 200 && response.status < 300) {
      const reloaded = await reloadSafely()
      if (reloaded.kind === 'failed') setRegionAlert(RELOAD_FAILED)
      onSaved(reloaded.kind === 'reloaded' ? reloaded.event : null)
      return { kind: 'saved' }
    }
    const refusal = classify(response)
    switch (refusal.kind) {
      case 'local':
        return refusal.refusal
      case 'serverUnreachable':
        return refusal
      case 'sessionExpired':
        // The API layer has already sent the organizer to the login page.
        return { kind: 'handledElsewhere' }
      case 'changedMeanwhile':
        setOpenRow(null)
        setRegionAlert(changedMeanwhile)
        await reloadSafely()
        return { kind: 'handledElsewhere' }
      case 'notInPreparation':
        setOpenRow(null)
        setRegionAlert(SETTINGS_FROZEN)
        await reloadSafely()
        return { kind: 'handledElsewhere' }
      case 'itemGone':
        setOpenRow(null)
        setRegionAlert(ITEM_GONE)
        await reloadSafely()
        return { kind: 'handledElsewhere' }
      case 'eventGone':
        await reloadSafely()
        return { kind: 'handledElsewhere' }
    }
  }

  async function reloadSafely(): Promise<ReloadOutcome> {
    try {
      return await reload(event._links.self)
    } catch {
      return { kind: 'failed' }
    }
  }

  function settleMenuWrite(write: () => Promise<ApiResponse>, onSaved: (reloaded: EventView | null) => void) {
    const classify = (response: ApiResponse): Classified<Extract<SubmitOutcome, { kind: 'fields' }>> => {
      const refusal = refusalOf(response)
      return refusal.kind === 'fields' ? { kind: 'local', refusal } : refusal
    }
    return settle(write, onSaved, classify, MENU_CHANGED_MEANWHILE)
  }

  async function setTheCupDeposit(link: Link, cupDepositCents: number): Promise<CupDepositOutcome> {
    const body: CupDepositBody = { cupDepositCents }
    const classify = (response: ApiResponse): Classified<Extract<CupDepositOutcome, { kind: 'amount' }>> => {
      const refusal = cupDepositRefusalOf(response)
      return refusal.kind === 'amount' ? { kind: 'local', refusal } : refusal
    }
    const outcome = await settle(
      () => followLink(link, body),
      (reloaded) => {
        setOpenRow(null)
        if (reloaded !== null) setAnnouncement(CUP_DEPOSIT_SAVED)
      },
      classify,
      EVENT_CHANGED_MEANWHILE,
    )
    // The form closed: "Modifier" takes the focus back, or the line once the event no longer offers it.
    if (outcome.kind === 'saved' || outcome.kind === 'handledElsewhere') focus(EDIT_CUP_DEPOSIT, CUP_DEPOSIT_LINE)
    return outcome
  }

  async function toggleCupLending(link: Link) {
    setCupLendingPending(true)
    const outcome = await settle<never>(
      () => followLink(link),
      (reloaded) => {
        if (reloaded !== null) setAnnouncement(CUP_DEPOSIT_SAVED)
      },
      cupLendingRefusalOf,
      EVENT_CHANGED_MEANWHILE,
    )
    if (outcome.kind === 'serverUnreachable') setRegionAlert(SERVER_UNREACHABLE)
    setCupLendingPending(false)
    // The switch was disabled while its change was sent, which dropped the focus: it is given back, unless the
    // organizer moved on to something else meanwhile.
    const focused = document.activeElement
    if (focused === null || focused === document.body || focused.matches(CUP_LENDING_SWITCH))
      focus(CUP_LENDING_SWITCH, CUP_DEPOSIT_LINE)
  }

  function nameIn(reloaded: EventView | null, id: string, fallback: string) {
    return reloaded?.menu.find((item) => item.id === id)?.name ?? fallback
  }

  function add(link: Link, item: MenuItemBody) {
    let addedId: string | undefined
    return settleMenuWrite(
      async () => {
        const response = await followLink(link, item)
        addedId = (response.body as { id?: string } | null)?.id
        return response
      },
      (reloaded) => {
        if (reloaded !== null) setAnnouncement(`« ${nameIn(reloaded, addedId ?? '', item.name)} » ajouté à la carte.`)
      },
    )
  }

  function revise(link: Link, id: string, item: MenuItemBody) {
    return settleMenuWrite(
      () => followLink(link, item),
      (reloaded) => {
        setOpenRow(null)
        if (reloaded !== null) setAnnouncement(`« ${nameIn(reloaded, id, item.name)} » corrigé.`)
        focus(`[data-focus="edit-${id}"]`)
      },
    )
  }

  function remove(link: Link, name: string) {
    return settleMenuWrite(
      () => followLink(link),
      (reloaded) => {
        setOpenRow(null)
        if (reloaded !== null) setAnnouncement(`« ${name} » retiré de la carte.`)
        focus('#menu-title')
      },
    )
  }

  function open(id: string, mode: Exclude<RowMode, 'idle'>, link: Link) {
    startAction()
    setOpenRow({ target: 'item', id, mode, link })
  }

  function openCupDeposit(link: Link) {
    startAction()
    setOpenRow({ target: 'cupDeposit', link })
  }

  function cancelCupDeposit() {
    setOpenRow(null)
    focus(EDIT_CUP_DEPOSIT)
  }

  function cancel(id: string, from: Exclude<RowMode, 'idle'>) {
    setOpenRow(null)
    focus(`[data-focus="${from === 'revising' ? 'edit' : 'remove'}-${id}"]`)
  }

  const addLink = event._links.addAMenuItem

  return (
    <Stack component="section" ref={sectionRef} aria-labelledby="menu-title" spacing={2}>
      <Typography variant="h2" id="menu-title" tabIndex={-1}>
        Carte
      </Typography>
      {event.status === 'OPEN' && (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'text.secondary' }}>
          <LockOutlined aria-hidden fontSize="small" />
          <Typography>{SETTINGS_FROZEN}</Typography>
        </Stack>
      )}
      {regionAlert !== null && <Banner tone="error">{regionAlert}</Banner>}
      {/* Always rendered, so that screen readers already watch the live region when an announcement arrives. */}
      <Box sx={announcement === '' ? visuallyHidden : undefined}>
        <Banner tone="success">{announcement}</Banner>
      </Box>
      <CupDepositRow
        event={event}
        editing={openRow?.target === 'cupDeposit'}
        lendingPending={cupLendingPending}
        onToggleLending={toggleCupLending}
        onEdit={openCupDeposit}
        onCancel={cancelCupDeposit}
        onSave={(cupDepositCents) =>
          openRow?.target === 'cupDeposit' ? setTheCupDeposit(openRow.link, cupDepositCents) : Promise.resolve(NOT_OPEN)
        }
      />
      {event.menu.length === 0 ? (
        <Typography color="text.secondary">Aucun article sur la carte pour l'instant.</Typography>
      ) : (
        <Paper variant="outlined" component="ul" aria-label="Articles de la carte" sx={{ m: 0, p: 0, listStyle: 'none' }}>
          {event.menu.map((item) => {
            const opened = openRow?.target === 'item' && openRow.id === item.id ? openRow : null
            return (
              <MenuItemRow
                key={item.id}
                item={item}
                mode={opened?.mode ?? 'idle'}
                onRevise={(link) => open(item.id, 'revising', link)}
                onAskToRemove={(link) => open(item.id, 'confirmingRemoval', link)}
                onCancel={(from) => cancel(item.id, from)}
                onSaveRevision={(revised) =>
                  opened === null ? Promise.resolve(NOT_OPEN) : revise(opened.link, item.id, revised)
                }
                onConfirmRemoval={() =>
                  opened === null ? Promise.resolve(NOT_OPEN) : remove(opened.link, item.name)
                }
              />
            )
          })}
        </Paper>
      )}
      {addLink !== undefined && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <MenuItemForm
            idPrefix="new-item"
            title={{ id: 'add-menu-item-title', text: 'Ajouter un article' }}
            initialValues={{ name: '', category: 'DRINK', price: '' }}
            submitLabel="Ajouter à la carte"
            pendingLabel="Ajout…"
            afterSave="clearNameAndPrice"
            onSubmit={(item) => add(addLink, item)}
          />
        </Paper>
      )}
    </Stack>
  )
}
