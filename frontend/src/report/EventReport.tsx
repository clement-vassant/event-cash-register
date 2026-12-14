import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableFooter from '@mui/material/TableFooter'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { useId, type ReactNode } from 'react'
import type { EventReportView } from '../api/organizerApi'
import { countOf } from '../format/counts'
import { formatCents } from '../format/euros'
import { Banner } from '../ui/Banner'

// `children` closes the right column: on a phone, it comes at the bottom of the page.
type Props = { report: EventReportView; cashFloatCents: number; children?: ReactNode }

const plural = new Intl.PluralRules('fr-FR')

export function EventReport({ report, cashFloatCents, children }: Props) {
  const detailId = useId()
  const cupsId = useId()
  const sold = report.salesCount > 0
  // Cups returned come out of the expected cash, even when nothing was sold.
  const cupsMoved = sold || report.cupsReturned > 0
  const oneCancelled = plural.select(report.cancelledSalesCount) === 'one'

  return (
    <Stack spacing={3}>
      {!sold && <Banner tone="info">Aucune vente enregistrée.</Banner>}
      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: '1fr', md: '400px 1fr' },
          alignItems: 'start',
        }}
      >
        <Stack spacing={3}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Box component="dl" sx={{ m: 0 }}>
              <Typography component="dt" color="text.secondary">
                Espèces attendues dans la caisse
              </Typography>
              <Typography component="dd" variant="h2" sx={{ m: 0 }}>
                {formatCents(report.expectedCashCents)}
              </Typography>
            </Box>
            <Typography color="text.secondary">Fond de caisse : {formatCents(cashFloatCents)}</Typography>
          </Paper>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Stack spacing={1.5}>
              <Pairs>
                <Pair term="Total encaissé">{formatCents(report.totalPaidCents)}</Pair>
              </Pairs>
              <Typography color="text.secondary">{countOf(report.salesCount, 'vente', 'ventes')}</Typography>
              <Pairs>
                <Pair term="Espèces">{formatCents(report.paidInCashCents)}</Pair>
                <Pair term="Carte">{formatCents(report.paidByCardCents)}</Pair>
              </Pairs>
            </Stack>
          </Paper>
        </Stack>
        <Stack spacing={3} sx={{ minWidth: 0 }}>
          {sold && (
            <Paper component="section" variant="outlined" aria-labelledby={detailId} sx={{ p: 2 }}>
              <Typography variant="h2" id={detailId}>
                Détail par article
              </Typography>
              <Table aria-labelledby={detailId}>
                <TableHead>
                  <TableRow>
                    <TableCell>Article</TableCell>
                    <TableCell align="right">Quantité</TableCell>
                    <TableCell align="right">Montant</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {report.lines.map((line) => (
                    <TableRow key={line.name}>
                      <TableCell component="th" scope="row">
                        {line.name}
                      </TableCell>
                      <TableCell align="right">{line.quantitySold}</TableCell>
                      <TableCell align="right">{formatCents(line.amountCents)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell component="th" scope="row">
                      Articles
                    </TableCell>
                    <TableCell />
                    <TableCell align="right">{formatCents(report.itemsTotalCents)}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </Paper>
          )}
          {cupsMoved && report.lendsCups && (
            <Paper component="section" variant="outlined" aria-labelledby={cupsId} sx={{ p: 2 }}>
              <Stack spacing={1.5}>
                <Typography variant="h2" id={cupsId}>
                  Gobelets
                </Typography>
                <Pairs>
                  <Pair term="Gobelets prêtés">{report.cupsLent}</Pair>
                  <Pair term="Consignes encaissées">{formatCents(report.cupDepositsPaidCents)}</Pair>
                  <Pair term="Gobelets rendus">{report.cupsReturned}</Pair>
                  <Pair term="Consignes rendues">{formatCents(report.cupDepositsRefundedCents)}</Pair>
                  <Pair term="Gobelets non rendus">{report.cupsNotReturned}</Pair>
                </Pairs>
              </Stack>
            </Paper>
          )}
          {report.cancelledSalesCount > 0 && (
            <Box>
              <Typography>
                {countOf(report.cancelledSalesCount, 'vente annulée', 'ventes annulées')} :{' '}
                {formatCents(report.cancelledSalesTotalCents)}
              </Typography>
              <Typography color="text.secondary">
                {oneCancelled ? 'Elle ne compte dans aucun total.' : 'Elles ne comptent dans aucun total.'}
              </Typography>
            </Box>
          )}
          {children}
        </Stack>
      </Box>
    </Stack>
  )
}

function Pairs({ children }: { children: ReactNode }) {
  return (
    <Box
      component="dl"
      sx={{ m: 0, display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 3, rowGap: 1.5 }}
    >
      {children}
    </Box>
  )
}

function Pair({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <Typography component="dt" color="text.secondary">
        {term}
      </Typography>
      <Typography component="dd" sx={{ m: 0, textAlign: 'right' }}>
        {children}
      </Typography>
    </>
  )
}
