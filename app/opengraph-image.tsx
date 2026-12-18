import { SOCIAL_IMAGE_ALT, renderSocialImage } from '@/lib/seo/social-image'

export const alt = SOCIAL_IMAGE_ALT
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return renderSocialImage()
}
