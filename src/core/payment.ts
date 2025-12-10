import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import {
  Payment,
  PaymentMethod,
  PaymentStatus,
  PaymentResult,
  Invoice,
  InvoiceStatus,
  PaymentError,
  ValidationError,
  PaymentMethodSchema,
  PaymentSchema,
  PaymentAmountSchema,
  InvoiceSchema
} from '../types';
import {
  generateReferenceNumber
} from '../utils';
import { applyPaymentToInvoice } from './invoice';
import { generateReceipt } from './receipt';


function validateInvoiceForPayment(invoice: Invoice): void {
  if (!invoice) {
    throw new ValidationError('Invoice is required');
  }

  if (invoice.status === InvoiceStatus.CANCELLED) {
    throw new PaymentError('Cannot process payment for cancelled invoice');
  }

  if (invoice.status === InvoiceStatus.DRAFT) {
    throw new PaymentError('Cannot process payment for draft invoice');
  }

  if (invoice.totalAmount <= 0) {
    throw new PaymentError('Cannot process payment for zero-amount invoice');
  }
}

/**
 * Processes a payment for an invoice (CORE FUNCTION)
 * 
 * Handles partial payments, full payments, and overpayments.
 * Updates invoice status accordingly and generates a receipt.
 * 
 * @param invoice - The invoice to process payment for
 * @param paymentAmount - The amount being paid
 * @param paymentMethod - The method of payment
 * @param paymentDate - Date of payment (defaults to now)
 * @returns PaymentResult with success status, payment, updated invoice, and receipt
 */
export function processPayment(
  invoice: Invoice,
  paymentAmount: number,
  paymentMethod: PaymentMethod,
  paymentDate: Date = new Date()
): PaymentResult {
  try {

    try {
      InvoiceSchema.parse(invoice);
      PaymentAmountSchema.parse(paymentAmount);
    } catch (err) {
      throw new ValidationError((err as z.ZodError).issues[0].message);
    }
    
    validateInvoiceForPayment(invoice);

    // Create payment record
    const payment: Payment = PaymentSchema.parse({
      id: uuidv4(),
      invoiceId: invoice.id,
      paymentMethod,
      amount: paymentAmount,
      paymentDate,
      referenceNumber: generateReferenceNumber(),
      status: PaymentStatus.COMPLETED
    });

    // Apply payment
    const updatedInvoice = InvoiceSchema.parse(
      applyPaymentToInvoice(invoice, paymentAmount)
    );

    // Generate receipt
    const receipt = generateReceipt(payment, updatedInvoice);

    let message: string;
    switch (updatedInvoice.status) {
      case InvoiceStatus.PAID:
        message = 'Payment processed successfully. Invoice fully paid.';
        break;
      case InvoiceStatus.OVERPAID:
        message = `Payment processed successfully. Overpayment of ${Math.abs(
          updatedInvoice.outstandingAmount
        ).toFixed(2)} detected.`;
        break;
      case InvoiceStatus.PARTIALLY_PAID:
        message = `Partial payment processed. Outstanding: ${updatedInvoice.outstandingAmount.toFixed(2)}.`;
        break;
      default:
        message = 'Payment processed successfully.';
    }

    return {
      success: true,
      payment,
      invoice: updatedInvoice,
      receipt,
      message
    };

  } catch (error) {
    const msg =
      error instanceof z.ZodError
        ? error.issues[0].message
        : error instanceof Error
        ? error.message
        : 'Unknown error';

    return {
      success: false,
      message: `Payment failed: ${msg}`
    };
  }
}


export function createPendingPayment(
  invoiceId: string,
  paymentAmount: number,
  paymentMethod: PaymentMethod,
  paymentDate: Date = new Date()
): Payment {
  try {
    PaymentAmountSchema.parse(paymentAmount);
    PaymentMethodSchema.parse(paymentMethod);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new ValidationError(error.issues[0].message);
    }
    throw error;
  }

  return {
    id: uuidv4(),
    invoiceId,
    paymentMethod,
    amount: paymentAmount,
    paymentDate,
    referenceNumber: generateReferenceNumber(),
    status: PaymentStatus.PENDING
  };
}

export function updatePaymentStatus(
  payment: Payment,
  status: PaymentStatus
): Payment {
  return {
    ...payment,
    status
  };
}

/**
 * Processes multiple payments for an invoice
 * 
 * @param invoice - The invoice to process payments for
 * @param payments - Array of payment amounts and methods
 * @returns Array of PaymentResults
 */
export function processMultiplePayments(
  invoice: Invoice,
  payments: Array<{ amount: number; method: PaymentMethod; date?: Date }>
): PaymentResult[] {
  const results: PaymentResult[] = [];
  let currentInvoice = invoice;

  for (const paymentInfo of payments) {
    const result = processPayment(
      currentInvoice,
      paymentInfo.amount,
      paymentInfo.method,
      paymentInfo.date
    );
    
    results.push(result);
    
    // Update current invoice for next payment
    if (result.success && result.invoice) {
      currentInvoice = result.invoice;
    } else {
      // Stop processing if payment failed
      break;
    }
  }

  return results;
}
