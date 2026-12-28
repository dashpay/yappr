// Build-time only. Release pins and validation are identical to the web loader.
const { readFileSync } = require('node:fs')
const path = require('node:path')
const { parseEnv } = require('node:util')
const { assertSnapshotPins, loadReleaseEnv } = require('../../scripts/release-config.cjs')

const VARIANTS = {
  // yap.pr itself. Its .env.mainnet leaves the members mainnet has not registered yet blank.
  mainnet: { envFile: '.env.mainnet', basePath: '', network: 'mainnet' },
  testnet: { envFile: '.env.testnet', basePath: '', network: 'testnet' },
  // D20: /staging serves the same release set; only the web handoff prefix differs.
  'staging-testnet': { envFile: '.env.testnet', basePath: '/staging', network: 'testnet' },
  devnet: { envFile: '.env.devnet', basePath: '/devnet', network: 'devnet' },
  // The mobile write suite's testnet set (mobile/e2e); no website serves it.
  e2e: { envFile: '.env.testnet-e2e', basePath: '/e2e', network: 'testnet' },
}

/**
 * The archival and moderation-log flags (docs/ARCHIVE_FRONTEND.md). Only a
 * non-release variant (devnet) may carry them, and they reach its bundle like
 * any other NEXT_PUBLIC key. The official apps (mainnet, testnet, staging-testnet) must
 * have both off. This check is the engine's own and does not rely on the web
 * loader's, so it still holds if that one changes.
 */
const MODERATION_FLAGS = ['NEXT_PUBLIC_MODERATION_VIEW', 'NEXT_PUBLIC_MODERATION_LOG']

/** As the web check (scripts/release-config.cjs): the view flag must be unset or empty, the log flag unset, empty or `0`. */
const OFF_VALUES = {
  NEXT_PUBLIC_MODERATION_VIEW: [undefined, ''],
  NEXT_PUBLIC_MODERATION_LOG: [undefined, '', '0'],
}

function assertModerationFlagsOff(variant, env) {
  const set = MODERATION_FLAGS.filter(key => !OFF_VALUES[key].includes(env[key]))
  if (set.length) {
    throw new Error(`The ${variant} engine is an official release build and must not enable ${set.join(', ')} (archival and moderation-log builds are not shipped by the official apps).`)
  }
}

/**
 * What the build's contracts let the app offer, by the web's rules
 * (`messagesAreAvailable`, `blocksAreAvailable`, `storefrontIsAvailable` and
 * `blogIsAvailable`; test/unit/build-config.test.ts holds the two together).
 * Decided at build time, so the app lays out its tabs before the engine boots.
 * @param {Record<string, string>} env
 */
function contractFeatures(env) {
  const named = (name) => Boolean(env[`NEXT_PUBLIC_${name}_CONTRACT_ID`]?.trim())
  return {
    messages: (env.NEXT_PUBLIC_DM_TOPOLOGY === 'v5' && named('YAPPR_DM_V5')) || named('YAPPR_DM'),
    blocks: named('YAPPR_BLOCKS'),
    store: named('YAPPR_STOREFRONT'),
    blog: named('YAPPR_BLOG'),
  }
}

/** The SDK's contract cache on mainnet, as next.config.js checks it: the snapshot proves the pins exist there. */
function mainnetBundleEnv(root, env) {
  assertSnapshotPins(JSON.parse(readFileSync(path.join(root, 'lib/contracts/bundled/mainnet.json'), 'utf8')), env)
  return { NEXT_PUBLIC_HAS_MAINNET_BUNDLE: '1' }
}

/** @returns {{env: Record<string, string>, storageEpoch: string, webBasePath: string, networkKey: string, features: Record<'messages' | 'blocks' | 'store' | 'blog', boolean>}} */
function variantConfig(root, variant) {
  const selected = VARIANTS[variant]
  if (!selected) throw new Error(`Unknown engine variant ${variant}; expected ${Object.keys(VARIANTS).join(', ')}`)
  const file = path.join(root, selected.envFile)
  const { network } = selected
  const configured = variant === 'devnet'
    ? parseEnv(readFileSync(file, 'utf8'))
    : loadReleaseEnv(file, {}, null, network)
  if (variant !== 'devnet') assertModerationFlagsOff(variant, configured)
  if (configured.NEXT_PUBLIC_NETWORK !== network) throw new Error(`${selected.envFile} must select ${network}`)
  if (configured.BASE_PATH !== undefined && configured.BASE_PATH !== selected.basePath) {
    throw new Error(`${selected.envFile} BASE_PATH must match ${selected.basePath || 'the root deployment'}`)
  }
  const env = Object.fromEntries(Object.entries(configured).filter(([key]) => key.startsWith('NEXT_PUBLIC_')))
  const storageEpoch = configured.STORAGE_EPOCH ?? ''
  const networkKey = network === 'devnet'
    ? `devnet-${env.NEXT_PUBLIC_DEVNET_NAME ?? 'unnamed'}`
    : [network, storageEpoch, selected.basePath].filter(Boolean).join('-').replace(/[^\w.-]/g, '.')
  return {
    storageEpoch,
    webBasePath: selected.basePath,
    networkKey,
    features: contractFeatures(env),
    // The native host namespaces storage and recognises unscoped session/secret keys.
    env: {
      ...env,
      ...(network === 'mainnet' ? mainnetBundleEnv(root, env) : {}),
      NODE_ENV: 'production', NEXT_PUBLIC_BASE_PATH: '', NEXT_PUBLIC_STORAGE_SCOPE: '',
    },
  }
}

module.exports = { VARIANTS, MODERATION_FLAGS, assertModerationFlagsOff, variantConfig }
