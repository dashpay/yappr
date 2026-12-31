import { describe, expect, it } from 'vitest'
import { isImgurImage } from './imgur-avatar'

describe('isImgurImage', () => {
  it.each(['https://i.imgur.com/AbCdEf1.jpeg', 'http://i.imgur.com/AbCdEf1.png', 'https://I.IMGUR.COM/a.jpg?1', ' https://i.imgur.com/a.gif ', 'https://i.imgur.com:443/a.jpg'])('matches %s', (url) => {
    expect(isImgurImage(url)).toBe(true)
  })

  it.each([
    'ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi',
    'https://example.com/i.imgur.com/a.jpg',
    'https://i.imgur.com.example.com/a.jpg',
    'https://i.imgur.com@example.com/a.jpg',
    'https://example.com/?url=https://i.imgur.com/a.jpg',
    '{"style":"thumbs","seed":"https://i.imgur.com/a.jpg"}',
    'data:image/svg+xml,https://i.imgur.com/a.jpg',
    '',
    null,
    undefined,
  ])('leaves %s alone', (url) => {
    expect(isImgurImage(url)).toBe(false)
  })
})
