'use client'

import { useState } from 'react'
import { XMarkIcon } from '@heroicons/react/24/outline'
import { Button } from '@/components/ui/button'
import { useAvatarUrl } from '@/components/ui/avatar-image'
import { IMGUR_AVATAR_REASON, IMGUR_AVATAR_TITLE, isImgurImage } from '@/lib/profile/imgur-avatar'
import { readScoped, writeScoped } from '@/lib/storage-scope'
import { cn } from '@/lib/utils'

/** The Imgur address this account closed the notice for: another one brings it back. */
const dismissedKey = (identityId: string) => `yappr_imgur_avatar_dismissed:${identityId}`

interface ImgurAvatarNoticeProps {
  /** The signed-in account: nobody is told about someone else's picture. */
  identityId: string
  /** Opens the avatar editor. */
  onUpload: () => void
  className?: string
}

/** Asks an account whose own avatar is on Imgur to upload it again. Closing it is remembered for the account and that picture. */
export function ImgurAvatarNotice({ identityId, onUpload, className }: ImgurAvatarNoticeProps) {
  const avatarUrl = useAvatarUrl(identityId)
  const [closed, setClosed] = useState<string | null>(null)

  if (!isImgurImage(avatarUrl) || closed === avatarUrl || readScoped(dismissedKey(identityId)) === avatarUrl) return null

  const dismiss = () => {
    writeScoped(dismissedKey(identityId), avatarUrl)
    setClosed(avatarUrl)
  }

  return (
    <section
      aria-label={IMGUR_AVATAR_TITLE}
      data-testid="imgur-avatar-notice"
      className={cn('flex items-start gap-2 rounded-2xl border border-gray-200 bg-yappr-50 p-4 dark:border-gray-800 dark:bg-yappr-950/30', className)}
    >
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">{IMGUR_AVATAR_TITLE}</h3>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{IMGUR_AVATAR_REASON} Upload it again to fix this.</p>
        <Button size="sm" className="mt-3" onClick={onUpload}>Upload picture</Button>
      </div>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={dismiss}
        className="-mr-2 -mt-2 rounded-full p-2 text-gray-500 hover:bg-gray-200/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yappr-500 dark:hover:bg-gray-800"
      >
        <XMarkIcon className="h-5 w-5" aria-hidden="true" />
      </button>
    </section>
  )
}
