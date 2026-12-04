import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, useState } from 'react'
import { Banner } from '../ui/Banner'

type Props = {
  cashRegisterPath: string
  volunteerAccessCode: string
  focusOnMount: boolean
}

type Copy = 'idle' | 'copied' | 'refused'

export function ShareCashRegister({ cashRegisterPath, volunteerAccessCode, focusOnMount }: Props) {
  const [copy, setCopy] = useState<Copy>('idle')
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Volunteers open it on their phone: the link must be absolute, from the origin the organizer reached the app at.
  const url = new URL(cashRegisterPath, window.location.origin).href

  useEffect(() => {
    if (focusOnMount) headingRef.current?.focus()
  }, [focusOnMount])

  async function copyLink() {
    setCopy('idle')
    try {
      await navigator.clipboard.writeText(url)
      setCopy('copied')
    } catch {
      setCopy('refused')
    }
  }

  return (
    <Paper
      component="section"
      variant="outlined"
      aria-labelledby="share-cash-register-title"
      sx={{ p: 2 }}
    >
      <Stack spacing={2}>
        <Typography variant="h2" id="share-cash-register-title" ref={headingRef} tabIndex={-1}>
          Partager la caisse aux bénévoles
        </Typography>
        {/* A QR code must stay dark on light to be scanned, even in the dark theme: its colors do not follow the theme. */}
        <Box sx={{ alignSelf: 'center', lineHeight: 0, width: { xs: 220, md: 300 } }}>
          <QRCodeSVG
            value={url}
            size={300}
            level="M"
            marginSize={4}
            bgColor="#FFFFFF"
            fgColor="#000000"
            title="QR code de la caisse bénévoles"
            role="img"
            style={{ width: '100%', height: 'auto' }}
          />
        </Box>
        <Typography>
          Les bénévoles scannent ce QR code avec leur téléphone, puis saisissent le code d'accès.
        </Typography>
        <Link href={url} sx={{ overflowWrap: 'anywhere' }}>
          {url}
        </Link>
        <Button variant="tonal" onClick={copyLink} sx={{ alignSelf: 'flex-start' }}>
          Copier le lien
        </Button>
        {copy === 'copied' && <Banner tone="success">Lien copié.</Banner>}
        {copy === 'refused' && <Banner tone="error">Copie impossible : sélectionnez le lien.</Banner>}
        <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 3 }}>
          <Typography component="dt" color="text.secondary" sx={{ alignSelf: 'center' }}>
            Code d'accès bénévoles
          </Typography>
          <Typography component="dd" variant="h2" sx={{ m: 0, letterSpacing: '0.2em' }}>
            {volunteerAccessCode}
          </Typography>
        </Box>
      </Stack>
    </Paper>
  )
}
