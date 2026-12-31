import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ImgurAvatarNotice } from '@/components/profile/imgur-avatar-notice'
import '@/app/globals.css'

/** The signed-in account and its stored avatar come from the query. */
const params = new URLSearchParams(window.location.search)
window.storedAvatar = params.get('avatar') ?? ''

function Fixture() {
  const [uploads, setUploads] = useState(0)
  return (
    <main>
      <ImgurAvatarNotice identityId={params.get('account') ?? 'alice'} onUpload={() => setUploads((n) => n + 1)} className="m-4" />
      <p data-testid="uploads">{uploads}</p>
    </main>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing fixture root')
createRoot(root).render(<Fixture />)
