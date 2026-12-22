import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { SITE_NAME } from '@/lib/site'

export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 }
export const SOCIAL_IMAGE_ALT = SITE_NAME + ': meals, made easier'

const LOGO_DATA_URI = 'data:image/png;base64,' + readFileSync(join(process.cwd(), 'public', 'brand', 'logo-192.png')).toString('base64')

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
          background: 'linear-gradient(135deg, #181411 0%, #7c2d12 60%, #c2410c 100%)',
          color: 'white',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          {/* satori (ImageResponse) cannot use next/image, so a plain img with a data URI is required here. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO_DATA_URI} alt="" width={84} height={84} style={{ borderRadius: 20 }} />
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
