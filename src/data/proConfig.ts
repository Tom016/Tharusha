/**
 * Pro tools: Creem (creem.io) license settings.
 *
 * TEST MODE (now): `testMode: true` accepts the two built-in test keys below without any network call,
 * so the whole unlock flow can be tried on localhost or GitHub Pages.
 *
 * LIVE MODE (later):
 *   1. In Creem, create two products with "License keys" enabled and copy their ids and checkout links here.
 *   2. Deploy serverless/creem-license-proxy.js (Cloudflare Worker, free tier) with your Creem API key as a secret,
 *      and put its URL in `licenseApiBase`. Creem's license endpoints need the secret `x-api-key`, which must
 *      never be shipped in this static site, so the browser talks to the proxy and the proxy talks to Creem.
 *   3. Set `testMode: false`.
 */
export const proConfig = {
  testMode: true,

  /** Base URL of the license proxy, e.g. 'https://creem-license.<you>.workers.dev'. Empty = no live checks. */
  licenseApiBase: '',

  oneTime: {
    productId: 'prod_REPLACE_ONE_TIME',
    checkoutUrl: '', // e.g. 'https://www.creem.io/payment/prod_xxx' (test: 'https://www.creem.io/test/payment/prod_xxx')
    price: '€5',
    title: 'One-Time Pass',
    blurb: '1 Pro export · Instant download',
  },
  lifetime: {
    productId: 'prod_REPLACE_LIFETIME',
    checkoutUrl: '',
    price: '€24',
    title: 'Lifetime Pro',
    blurb: 'Unlimited exports across all Pro tools forever',
  },

  /**
   * How a One-Time Pass is "spent" after its export:
   *  - 'deactivate': call Creem /licenses/deactivate (as specified). Note: Creem treats this as freeing the
   *    activation slot, so the same key could be activated again on another browser.
   *  - 'keep-activation': leave the activation in place. With the product's activation limit set to 1 in Creem,
   *    any second activation is refused, which makes the pass truly single-use.
   */
  oneTimeSpendMode: 'keep-activation' as 'deactivate' | 'keep-activation',

  /** Lifetime keys are re-checked silently at most this often. */
  revalidateHours: 24,

  testKeys: {
    oneTime: 'CREEM-TEST-ONCE-2026',
    lifetime: 'CREEM-TEST-PRO-2026',
  },
}

export const oneTimeProductId = proConfig.oneTime.productId
export const lifetimeProductId = proConfig.lifetime.productId
export const oneTimeCheckoutUrl = proConfig.oneTime.checkoutUrl
export const lifetimeCheckoutUrl = proConfig.lifetime.checkoutUrl
