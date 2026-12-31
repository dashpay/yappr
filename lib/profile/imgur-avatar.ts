/**
 * Pictures on Imgur: it refuses the image proxy every non-IPFS picture loads
 * through (lib/media/remote-media), so an avatar kept there shows as the
 * default one. Its owner, and nobody else, is asked to upload it again.
 *
 * Pure, with no imports: the mobile app shares it (mobile/app/src/lib-allowlist.ts).
 */

const IMGUR_IMAGE = /^https?:\/\/i\.imgur\.com(?::\d+)?(?:[/?#]|$)/i

export function isImgurImage(url: string | null | undefined): url is string {
  return IMGUR_IMAGE.test(url?.trim() ?? '')
}

export const IMGUR_AVATAR_TITLE = 'Your profile picture may not show'
export const IMGUR_AVATAR_REASON = 'It’s stored on Imgur, which often stops Yappr from loading it, so people may see a default picture instead.'
