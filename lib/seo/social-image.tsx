import { ImageResponse } from 'next/og'
import { SITE_NAME } from '@/lib/site'

export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 }
export const SOCIAL_IMAGE_ALT = SITE_NAME + ': meals, made easier'

/** Link-preview card shared by Open Graph and Twitter. Built once at build time. */
export function renderSocialImage(): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: 'linear-gradient(135deg, #0f4d47 0%, #176b63 60%, #1f8b80 100%)',
          color: 'white',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              background: 'white',
              color: '#176b63',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 36,
              fontWeight: 800,
            }}
          >
            HM
          </div>
          <div style={{ fontSize: 34, fontWeight: 700 }}>{SITE_NAME}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ fontSize: 88, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05 }}>Meals, made easier.</div>
          <div style={{ fontSize: 34, opacity: 0.88, maxWidth: 900, lineHeight: 1.35 }}>
            Find nearby mess services, pause meals before the cutoff, and keep a verified record of every meal.
          </div>
        </div>
      </div>
    ),
    { ...SOCIAL_IMAGE_SIZE },
  )
}
