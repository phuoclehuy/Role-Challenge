import { z } from 'zod';

export const InvoiceItemInputSchema = z.object({
  description: z.string().trim().min(1, "Description cannot be empty"),
  quantity: z.number().positive("Quantity must be greater than zero"),
  unitPrice: z.number().positive("Unit price must be greater than zero")
});


export const InvoiceItemSchema = InvoiceItemInputSchema.extend({
  id: z.string().uuid(),
  lineTotal: z.number(),
  taxRate: z.number().nonnegative(),
  taxAmount: z.number()
});

export const InvoiceStatusSchema = z.enum([
  "draft",
  "open",
  "partially_paid",
  "paid",
  "overpaid",
  "cancelled"
]);

export const InvoiceSchema = z.object({
  id: z.string().uuid(),
  invoiceNumber: z.string(),
  invoiceDate: z.date(),
  items: z.array(InvoiceItemSchema),
  totalAmount: z.number(),
  totalTax: z.number(),
  outstandingAmount: z.number(),
  status: InvoiceStatusSchema
});

export const PaymentMethodSchema = z.enum([
  "cash",
  "bank_transfer",
  "credit_card",
  "debit_card"
]);


export const PaymentStatusSchema = z.enum([
  "pending",
  "completed",
  "failed",
  "refunded"
]);


export const PaymentSchema = z.object({
  id: z.string().uuid(),
  invoiceId: z.string().uuid(),
  paymentMethod: PaymentMethodSchema,
  amount: z.number().positive("Payment amount must be greater than zero"),
  paymentDate: z.date(),
  referenceNumber: z.string(),
  status: PaymentStatusSchema
});


export const ReceiptItemSchema = z.object({
  id: z.string().uuid(),
  description: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
  lineTotal: z.number(),
  taxAmount: z.number(),
  totalWithTax: z.number()
});


export const ReceiptSchema = z.object({
  id: z.string().uuid(),
  paymentId: z.string().uuid(),
  receiptNumber: z.string(),
  receiptDate: z.date(),
  totalPaid: z.number(),
  remainingBalance: z.number(),
  items: z.array(ReceiptItemSchema)
});


export const TaxRateSchema = z.number()
  .nonnegative("Tax rate cannot be negative")
  .max(1, "Tax rate must be between 0 and 1 (e.g., 0.07 for 7%)");

export const PaymentAmountSchema = z.number().nonnegative("Payment amount cannot be negative");

export type InvoiceItemInput = z.infer<typeof InvoiceItemInputSchema>;
export type InvoiceItem = z.infer<typeof InvoiceItemSchema>;
export type Invoice = z.infer<typeof InvoiceSchema>;
export type Payment = z.infer<typeof PaymentSchema>;
export type ReceiptItem = z.infer<typeof ReceiptItemSchema>;
export type Receipt = z.infer<typeof ReceiptSchema>;


export enum InvoiceStatus {
  DRAFT = 'draft',
  OPEN = 'open',
  PARTIALLY_PAID = 'partially_paid',
  PAID = 'paid',
  OVERPAID = 'overpaid',
  CANCELLED = 'cancelled'
}

export enum PaymentMethod {
  CASH = 'cash',
  BANK_TRANSFER = 'bank_transfer',
  CREDIT_CARD = 'credit_card',
  DEBIT_CARD = 'debit_card'
}

export enum PaymentStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  FAILED = 'failed',
  REFUNDED = 'refunded'
}

// ========== Additional Types ==========

export interface InvoiceTotals {
  subtotal: number;
  totalTax: number;
  total: number;
  items: InvoiceItem[];
}

export interface PaymentResult {
  success: boolean;
  payment?: Payment;
  invoice?: Invoice;
  message: string;
  receipt?: Receipt;
}

// ========== Custom Errors ==========

export class PaymentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaymentError';
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
