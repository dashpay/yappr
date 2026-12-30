import { describe, expect, it, vi } from 'vitest'

const contract = vi.hoisted(() => ({ elected: null as { interim: string } | null }))

vi.mock('@/lib/moderated-contracts', async (load) => ({
  ...await load<object>(),
  moderatedContract: () => ({ elected: () => contract.elected }),
}))

const { platformInfo } = await import('../../src/dto/capabilities')

describe('capabilities.postingMayBeClosed', () => {
  it("holds for every elected contract, whatever interim the committed file declares (mainnet's registered one differs)", () => {
    for (const interim of ['contractOwner', 'notYetUsable']) {
      contract.elected = { interim }
      expect(platformInfo().capabilities.postingMayBeClosed).toBe(true)
    }
  })

  it('does not hold for a contract that elects no moderators', () => {
    contract.elected = null
    expect(platformInfo().capabilities.postingMayBeClosed).toBe(false)
  })
})
