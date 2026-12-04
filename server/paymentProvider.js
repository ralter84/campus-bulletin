
/**
 * @typedef {{ verify(input: { outcome: 'success' | 'failure' }): Promise<boolean> }} PaymentProvider
 */

/** @type {PaymentProvider} */
export const mockPaymentProvider = {
  async verify({ outcome }) {
    return outcome === 'success'
  },
}
