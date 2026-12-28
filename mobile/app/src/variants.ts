/**
 * Build variants (ADR-001 E6). Shared by app.config.ts (build time, Node) and
 * src/config.ts (run time), so it must stay free of React Native imports.
 *
 * Each variant registers only its own URL scheme, so side-by-side installs
 * never compete for a link (or a wallet's sign-in callback). `webBaseUrl` includes
 * the yap.pr prefix whose links (universal links / App Links) the variant
 * claims (UX_SPEC §3.5).
 */
export const VARIANTS = {
  devnet: {
    name: 'Yappr Dev',
    applicationId: 'pr.yap.app.dev',
    scheme: 'yappr-dev',
    webBaseUrl: 'https://yap.pr/devnet',
    network: 'devnet',
  },
  'staging-testnet': {
    name: 'Yappr Staging',
    applicationId: 'pr.yap.app.staging',
    scheme: 'yappr-staging',
    webBaseUrl: 'https://yap.pr/staging',
    network: 'testnet',
  },
  testnet: {
    name: 'Yappr Beta',
    applicationId: 'pr.yap.app.beta',
    scheme: 'yappr-beta',
    webBaseUrl: 'https://yap.pr',
    network: 'testnet',
  },
  // The mobile write suite's own build (mobile/e2e): the testnet set in .env.testnet-e2e, which
  // no website serves, so its web links name a prefix nothing claims. Never shipped.
  e2e: {
    name: 'Yappr E2E',
    applicationId: 'pr.yap.app.e2e',
    scheme: 'yappr-e2e',
    webBaseUrl: 'https://yap.pr/e2e',
    network: 'testnet',
  },
  production: {
    name: 'Yappr',
    applicationId: 'pr.yap.app',
    scheme: 'yappr',
    webBaseUrl: 'https://yap.pr',
    network: 'mainnet',
  },
} as const;

export type Variant = keyof typeof VARIANTS;
export type Network = (typeof VARIANTS)[Variant]['network'];

export function isVariant(value: string): value is Variant {
  return Object.hasOwn(VARIANTS, value);
}

/** The variant whose bundle id / application id is `applicationId`, if any. */
export function variantForApplicationId(applicationId: string): Variant | undefined {
  return (Object.keys(VARIANTS) as Variant[]).find(
    (v) => VARIANTS[v].applicationId === applicationId,
  );
}

/** The variant whose iOS bundle id YAPPR_IOS_BUNDLE_ID may replace with one of its own. */
export const IOS_BUNDLE_ID_OVERRIDE_VARIANT: Variant = 'testnet';

/**
 * The Yappr Beta App Store record. The mainnet app reaches TestFlight on it
 * until `pr.yap.app` has a record of its own (mobile/RELEASE.md, TestFlight),
 * so it is the one id two variants may be signed for.
 */
export const BETA_RECORD_BUNDLE_ID = VARIANTS.testnet.applicationId;

/**
 * The iOS bundle id a build is signed for: the variant's own id, or
 * YAPPR_IOS_BUNDLE_ID when its App Store record lives under another id
 * (mobile/RELEASE.md, TestFlight): any free id for testnet, and only the Yappr
 * Beta record for production. Android always keeps the variant's id. iOS bundle
 * ids are case-insensitive, so a reserved id in any case is refused.
 */
export function resolveIosBundleId(variant: Variant, override: string | undefined): string {
  if (override === undefined || override === '') return VARIANTS[variant].applicationId;
  if (variant === 'production') {
    if (override !== BETA_RECORD_BUNDLE_ID) {
      throw new Error(`YAPPR_IOS_BUNDLE_ID may only be ${BETA_RECORD_BUNDLE_ID} for production, got "${override}".`);
    }
    return override;
  }
  if (variant !== IOS_BUNDLE_ID_OVERRIDE_VARIANT) {
    throw new Error(`YAPPR_IOS_BUNDLE_ID applies to the ${IOS_BUNDLE_ID_OVERRIDE_VARIANT} and production variants only, not ${variant}.`);
  }
  if (!/^[A-Za-z][A-Za-z0-9-]*(\.[A-Za-z0-9][A-Za-z0-9-]*)+$/.test(override)) {
    throw new Error(`YAPPR_IOS_BUNDLE_ID must be a reverse-DNS bundle id, got "${override}".`);
  }
  const reserved = (Object.keys(VARIANTS) as Variant[]).find(
    (v) => v !== variant && VARIANTS[v].applicationId.toLowerCase() === override.toLowerCase(),
  );
  if (reserved) {
    throw new Error(`YAPPR_IOS_BUNDLE_ID "${override}" is the ${reserved} variant's id, not ${variant}'s.`);
  }
  return override;
}
