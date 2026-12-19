'use client'

export default function GlobalError({
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  return (
    <html lang="de">
      <body style={{ margin: 0, background: '#25241b', color: '#f2f2f2', fontFamily: 'Arial, Helvetica, sans-serif' }}>
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 420, border: '1px solid rgba(255,255,255,0.14)', background: '#1d1c15', borderRadius: 24, padding: 32, textAlign: 'center' }}>
            <p style={{ letterSpacing: '0.12em', fontSize: 26, margin: 0 }}>AWG</p>
            <h1 style={{ fontWeight: 300, fontSize: 24 }}>Seite konnte nicht geladen werden</h1>
            <p style={{ color: '#b5b2a3', fontSize: 14, lineHeight: 1.6 }}>
              Bitte versuche es erneut. Wenn das Problem bleibt, melde dich bei AWG.
            </p>
            <button
              type="button"
              onClick={() => retry()}
              style={{ marginTop: 16, minHeight: 44, border: 0, borderRadius: 999, background: '#f2f2f2', color: '#1d1c15', padding: '0 20px', fontWeight: 500 }}
            >
              Erneut versuchen
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
