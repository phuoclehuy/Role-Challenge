import {
  calculateInvoiceTotal,
  createInvoice,
  updateInvoiceStatus,
  applyPaymentToInvoice
} from '../core/invoice';
import { InvoiceStatus, ValidationError } from '../types';

describe('Invoice Test', () => {
  describe('calculateInvoiceTotal', () => {
    test('should calculate correct totals for basic invoice', () => {
      const items = [
        { description: 'Monthly Fee', quantity: 1, unitPrice: 500.0 },
        { description: 'Activity Fee', quantity: 2, unitPrice: 25.5 }
      ];
      const taxRate = 0.07;

      const result = calculateInvoiceTotal(items, taxRate);

      expect(result.subtotal).toBe(551.0);
      expect(result.totalTax).toBe(38.57);
      expect(result.total).toBe(589.57);
      expect(result.items).toHaveLength(2);
    });

    test('should handle single item invoice', () => {
      const items = [
        { description: 'Service', quantity: 1, unitPrice: 100.0 }
      ];
      const taxRate = 0.07;

      const result = calculateInvoiceTotal(items, taxRate);

      expect(result.subtotal).toBe(100.0);
      expect(result.totalTax).toBe(7.0);
      expect(result.total).toBe(107.0);
    });

    test('should handle empty invoice', () => {
      const items: any[] = [];
      const taxRate = 0.07;

      const result = calculateInvoiceTotal(items, taxRate);

      expect(result.subtotal).toBe(0);
      expect(result.totalTax).toBe(0);
      expect(result.total).toBe(0);
      expect(result.items).toHaveLength(0);
    });

    test('should handle zero tax rate', () => {
      const items = [
        { description: 'Service', quantity: 1, unitPrice: 100.0 }
      ];
      const taxRate = 0.0;

      const result = calculateInvoiceTotal(items, taxRate);

      expect(result.subtotal).toBe(100.0);
      expect(result.totalTax).toBe(0.0);
      expect(result.total).toBe(100.0);
    });

    test('should round currency correctly', () => {
      const items = [
        { description: 'Service', quantity: 3, unitPrice: 33.333 }
      ];
      const taxRate = 0.07;

      const result = calculateInvoiceTotal(items, taxRate);

      // 3 * 33.333 = 99.999 -> 100.00
      expect(result.subtotal).toBe(100.0);
      expect(result.totalTax).toBe(7.0);
      expect(result.total).toBe(107.0);
    });

    test('should throw error for negative quantity', () => {
      const items = [
        { description: 'Service', quantity: -1, unitPrice: 100.0 }
      ];
      const taxRate = 0.07;

      expect(() => calculateInvoiceTotal(items, taxRate)).toThrow(ValidationError);
    });

    test('should throw error for negative price', () => {
      const items = [
        { description: 'Service', quantity: 1, unitPrice: -100.0 }
      ];
      const taxRate = 0.07;

      expect(() => calculateInvoiceTotal(items, taxRate)).toThrow(ValidationError);
    });

    test('should throw error for invalid tax rate', () => {
      const items = [
        { description: 'Service', quantity: 1, unitPrice: 100.0 }
      ];
      const taxRate = 1.5; // invalid tax rate

      expect(() => calculateInvoiceTotal(items, taxRate)).toThrow(ValidationError);
    });

    test('should throw error for negative tax rate', () => {
      const items = [
        { description: 'Service', quantity: 1, unitPrice: 100.0 }
      ];
      const taxRate = -0.07;

      expect(() => calculateInvoiceTotal(items, taxRate)).toThrow(ValidationError);
    });

    test('should throw error for empty description', () => {
      const items = [
        { description: '', quantity: 1, unitPrice: 100.0 }
      ];
      const taxRate = 0.07;

      expect(() => calculateInvoiceTotal(items, taxRate)).toThrow(ValidationError);
    });

    test('should throw error for zero quantity', () => {
      const items = [
        { description: 'Service', quantity: 0, unitPrice: 100.0 }
      ];
      const taxRate = 0.07;

      expect(() => calculateInvoiceTotal(items, taxRate)).toThrow(ValidationError);
    });

    test('should handle very large amounts', () => {
      const items = [
        { description: 'Large Service', quantity: 1, unitPrice: 999999.99 }
      ];
      const taxRate = 0.07;

      const result = calculateInvoiceTotal(items, taxRate);

      expect(result.subtotal).toBe(999999.99);
      expect(result.totalTax).toBe(70000.0);
      expect(result.total).toBe(1069999.99);
    });

    test('should handle multiple decimal places correctly', () => {
      const items = [
        { description: 'Service', quantity: 7, unitPrice: 12.345 }
      ];
      const taxRate = 0.07;

      const result = calculateInvoiceTotal(items, taxRate);

      expect(result.subtotal).toBe(86.42); // 7 * 12.345 = 86.415 -> 86.42
      expect(result.totalTax).toBe(6.05); // 86.42 * 0.07 = 6.0494 -> 6.05
      expect(result.total).toBe(92.47);
    });
  });

  describe('createInvoice', () => {
    test('should create a valid invoice', () => {
      const items = [
        { description: 'Monthly Fee', quantity: 1, unitPrice: 500.0 }
      ];
      const taxRate = 0.07;

      const invoice = createInvoice(items, taxRate);

      expect(invoice.id).toBeDefined();
      expect(invoice.invoiceNumber).toBeDefined();
      expect(invoice.invoiceDate).toBeInstanceOf(Date);
      expect(invoice.items).toHaveLength(1);
      expect(invoice.totalAmount).toBe(535.0);
      expect(invoice.totalTax).toBe(35.0);
      expect(invoice.outstandingAmount).toBe(535.0);
      expect(invoice.status).toBe(InvoiceStatus.OPEN);
    });

    test('should use provided invoice date', () => {
      const items = [
        { description: 'Service', quantity: 1, unitPrice: 100.0 }
      ];
      const taxRate = 0.07;
      const customDate = new Date('2024-01-15');

      const invoice = createInvoice(items, taxRate, customDate);

      expect(invoice.invoiceDate).toEqual(customDate);
    });
  });

  describe('updateInvoiceStatus', () => {
    test('should set status to PAID when outstanding is zero', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      invoice.outstandingAmount = 0;

      const updated = updateInvoiceStatus(invoice);

      expect(updated.status).toBe(InvoiceStatus.PAID);
    });

    test('should set status to OVERPAID when outstanding is negative', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      invoice.outstandingAmount = -50;

      const updated = updateInvoiceStatus(invoice);

      expect(updated.status).toBe(InvoiceStatus.OVERPAID);
    });

    test('should set status to PARTIALLY_PAID when partially paid', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      invoice.outstandingAmount = 50;

      const updated = updateInvoiceStatus(invoice);

      expect(updated.status).toBe(InvoiceStatus.PARTIALLY_PAID);
    });

    test('should set status to ISSUED when not paid', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      const updated = updateInvoiceStatus(invoice);

      expect(updated.status).toBe(InvoiceStatus.OPEN);
    });
  });

  describe('applyPaymentToInvoice', () => {
    test('should reduce outstanding amount correctly', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      const paymentAmount = 50.0;

      const updated = applyPaymentToInvoice(invoice, paymentAmount);

      expect(updated.outstandingAmount).toBe(57.0); // 107 - 50
      expect(updated.status).toBe(InvoiceStatus.PARTIALLY_PAID);
    });

    test('should handle full payment', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      const paymentAmount = 107.0;

      const updated = applyPaymentToInvoice(invoice, paymentAmount);

      expect(updated.outstandingAmount).toBe(0);
      expect(updated.status).toBe(InvoiceStatus.PAID);
    });

    test('should handle overpayment', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      const paymentAmount = 150.0;

      const updated = applyPaymentToInvoice(invoice, paymentAmount);

      expect(updated.outstandingAmount).toBe(-43.0); // 107 - 150
      expect(updated.status).toBe(InvoiceStatus.OVERPAID);
    });

    test('should throw error for negative payment', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      expect(() => applyPaymentToInvoice(invoice, -50)).toThrow(ValidationError);
    });
  });
});
