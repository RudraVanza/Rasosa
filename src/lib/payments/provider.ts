export interface PaymentIntentInput {
  appointmentId: string;
  amountInr: number;
  customerEmail: string;
}

export interface PaymentIntentResult {
  method: "pay_at_shop" | "razorpay_upi";
  status: "pending_at_shop" | "not_configured";
  orderId?: string;
}

/**
 * Payment provider abstraction.
 * Pay at Shop is active by default; Razorpay UPI stays a clean hook for future enablement.
 */
export interface PaymentProvider {
  readonly method: "pay_at_shop" | "razorpay_upi";
  createIntent(input: PaymentIntentInput): Promise<PaymentIntentResult>;
}

export class PayAtShopProvider implements PaymentProvider {
  readonly method = "pay_at_shop" as const;

  async createIntent(_input: PaymentIntentInput): Promise<PaymentIntentResult> {
    void _input;
    return { method: this.method, status: "pending_at_shop" };
  }
}

export class RazorpayUpiStubProvider implements PaymentProvider {
  readonly method = "razorpay_upi" as const;

  async createIntent(_input: PaymentIntentInput): Promise<PaymentIntentResult> {
    void _input;
    // Hook reserved for future Razorpay UPI integration
    return { method: this.method, status: "not_configured" };
  }
}

export function getActivePaymentProvider(): PaymentProvider {
  return new PayAtShopProvider();
}
