import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import {
  Invoice,
  InvoiceItem,
  InvoiceItemInput,
  InvoiceTotals,
  InvoiceStatus,
  InvoiceItemInputSchema,
  InvoiceItemSchema,
  TaxRateSchema,
  ValidationError,
  PaymentAmountSchema
} from '../types';
import {
  roundCurrency,
  generateInvoiceNumber
} from '../utils';

/**
 * Calculates the total for an invoice including all items and taxes (CORE FUNCTION)
 * 
 * @param items - Array of invoice item inputs
 * @param taxRate - Tax rate as a decimal (e.g., 0.07 for 7%)
 * @returns InvoiceTotals with calculated subtotal, tax, and total
 * 
 * @example
 * const items = [
 *   { description: "Monthly Fee", quantity: 1, unitPrice: 500.00 },
 *   { description: "Activity Fee", quantity: 2, unitPrice: 25.50 }
 * ];
 * const result = calculateInvoiceTotal(items, 0.07);
 * // Returns: { subtotal: 551.00, totalTax: 38.57, total: 589.57, items: [...] }
 */
export function calculateInvoiceTotal(
  items: InvoiceItemInput[],
  taxRate: number
): InvoiceTotals {

  try {
    TaxRateSchema.parse(taxRate);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new ValidationError(error.issues[0].message);
    }
    throw error;
  }

  items.forEach((item, idx) => {
    try {
      InvoiceItemInputSchema.parse(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ValidationError(`Item ${idx + 1}: ${error.issues[0].message}`);
      }
      throw error;
    }
  });

  //Edge case: empty items, return zeros
  if (items.length === 0) {
    return {
      subtotal: 0,
      totalTax: 0,
      total: 0,
      items: []
    };
  }

  let subtotal = 0;
  let totalTax = 0;
  const calculatedItems: InvoiceItem[] = [];

  for (const item of items) {
    const lineTotal = roundCurrency(item.quantity * item.unitPrice);
    const taxAmount = roundCurrency(lineTotal * taxRate);

    const calculatedItem: InvoiceItem = InvoiceItemSchema.parse({
      ...item,
      id: uuidv4(),
      lineTotal,
      taxRate,
      taxAmount
    });

    subtotal += lineTotal;
    totalTax += taxAmount;
    calculatedItems.push(calculatedItem);
  }

  return {
    subtotal: roundCurrency(subtotal),
    totalTax: roundCurrency(totalTax),
    total: roundCurrency(subtotal + totalTax),
    items: calculatedItems
  };
}


export function createInvoice(
  items: InvoiceItemInput[],
  taxRate: number,
  invoiceDate: Date = new Date()
): Invoice {
  const totals = calculateInvoiceTotal(items, taxRate);

  const invoice: Invoice = {
    id: uuidv4(),
    invoiceNumber: generateInvoiceNumber(),
    invoiceDate: invoiceDate,
    items: totals.items,
    totalAmount: totals.total,
    totalTax: totals.totalTax,
    outstandingAmount: totals.total,
    status: InvoiceStatus.OPEN
  };

  return invoice;
}


export function updateInvoiceStatus(invoice: Invoice): Invoice {
  const outstanding = roundCurrency(invoice.outstandingAmount);

  let status: InvoiceStatus;
  
  if (outstanding < 0) {
    status = InvoiceStatus.OVERPAID;
  } else if (outstanding === 0) {
    status = InvoiceStatus.PAID;
  } else if (outstanding < invoice.totalAmount) {
    status = InvoiceStatus.PARTIALLY_PAID;
  } else {
    status = InvoiceStatus.OPEN;
  }

  return {
    ...invoice,
    status,
    outstandingAmount: outstanding
  };
}

export function applyPaymentToInvoice(
  invoice: Invoice,
  paymentAmount: number
): Invoice {

  try {
    PaymentAmountSchema.parse(paymentAmount);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new ValidationError(error.issues[0].message);
    }
    throw error;
  }

  const newOutstanding = roundCurrency(invoice.outstandingAmount - paymentAmount);

  const updatedInvoice: Invoice = {
    ...invoice,
    outstandingAmount: newOutstanding
  };

  return updateInvoiceStatus(updatedInvoice);
}
