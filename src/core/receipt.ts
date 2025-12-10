import { v4 as uuidv4 } from 'uuid';
import {
  Receipt,
  ReceiptItem,
  Payment,
  Invoice,
  ValidationError,
  PaymentSchema,
  InvoiceSchema
} from '../types';
import {
  roundCurrency,
  generateReceiptNumber
} from '../utils';
import z from 'zod';

/**
 * Generates a receipt for a payment (CORE FUNCTION)
 * 
 * Creates a detailed receipt showing payment allocation to invoice items,
 * calculates remaining balance, and includes payment reference information.
 * 
 * @param payment - The payment that was made
 * @param invoice - The invoice (after payment has been applied)
 * @param receiptDate - Date of receipt generation (defaults to payment date)
 * @returns Receipt object
 */
export function generateReceipt(
  payment: Payment,
  invoice: Invoice,
  receiptDate?: Date
): Receipt {

  try{
    PaymentSchema.parse(payment);
    InvoiceSchema.parse(invoice);
  }
  catch(err){
    throw new ValidationError((err as z.ZodError).issues[0].message);
  }

  if (payment.invoiceId !== invoice.id) {
    throw new ValidationError('Payment and invoice IDs do not match');
  }

  // Convert invoice items to receipt items
  const receiptItems: ReceiptItem[] = invoice.items.map(item => {
    const totalWithTax = roundCurrency(item.lineTotal + item.taxAmount);
    
    return {
      id: item.id,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
      taxAmount: item.taxAmount,
      totalWithTax: totalWithTax
    };
  });

  // Create receipt
  const receipt: Receipt = {
    id: uuidv4(),
    paymentId: payment.id,
    receiptNumber: generateReceiptNumber(),
    receiptDate: receiptDate || payment.paymentDate,
    totalPaid: payment.amount,
    remainingBalance: roundCurrency(invoice.outstandingAmount),
    items: receiptItems
  };

  return receipt;
}

/**
 * Formats a receipt for display/printing
 * 
 * @param receipt - Receipt to format
 * @param payment - Associated payment
 * @param invoice - Associated invoice
 * @returns Formatted receipt string
 */
export function formatReceipt(
  receipt: Receipt,
  payment: Payment,
  invoice: Invoice
): string {
  const lines: string[] = [];
  
  lines.push('═══════════════════════════════════════════');
  lines.push('              PAYMENT RECEIPT              ');
  lines.push('═══════════════════════════════════════════');
  lines.push('');
  lines.push(`Receipt Number:   ${receipt.receiptNumber}`);
  lines.push(`Receipt Date:     ${receipt.receiptDate.toLocaleDateString()}`);
  lines.push(`Invoice Number:   ${invoice.invoiceNumber}`);
  lines.push(`Payment Reference: ${payment.referenceNumber}`);
  lines.push(`Payment Method:   ${payment.paymentMethod.toUpperCase()}`);
  lines.push('');
  lines.push('───────────────────────────────────────────');
  lines.push('ITEMS');
  lines.push('───────────────────────────────────────────');
  
  receipt.items.forEach(item => {
    lines.push(`${item.description}`);
    lines.push(`  Qty: ${item.quantity} × $${item.unitPrice.toFixed(2)} = $${item.lineTotal.toFixed(2)}`);
    lines.push(`  Tax: $${item.taxAmount.toFixed(2)}`);
    lines.push(`  Total: $${item.totalWithTax.toFixed(2)}`);
    lines.push('');
  });
  
  lines.push('───────────────────────────────────────────');
  lines.push('PAYMENT SUMMARY');
  lines.push('───────────────────────────────────────────');
  lines.push(`Invoice Total:    $${invoice.totalAmount.toFixed(2)}`);
  lines.push(`Amount Paid:      $${receipt.totalPaid.toFixed(2)}`);
  lines.push(`Remaining Balance: $${receipt.remainingBalance.toFixed(2)}`);
  
  if (receipt.remainingBalance < 0) {
    lines.push(`Overpayment:      $${Math.abs(receipt.remainingBalance).toFixed(2)}`);
  }
  
  lines.push('═══════════════════════════════════════════');
  
  return lines.join('\n');
}

export function validateReceipt(
  receipt: Receipt,
  payment: Payment,
  invoice: Invoice
): boolean {
  if (receipt.paymentId !== payment.id) {
    throw new ValidationError('Receipt payment ID does not match payment');
  }
  
  if (payment.invoiceId !== invoice.id) {
    throw new ValidationError('Payment invoice ID does not match invoice');
  }
  
  if (receipt.totalPaid !== payment.amount) {
    throw new ValidationError('Receipt total paid does not match payment amount');
  }
  
  if (receipt.items.length !== invoice.items.length) {
    throw new ValidationError('Receipt items count does not match invoice items');
  }
  
  return true;
}
