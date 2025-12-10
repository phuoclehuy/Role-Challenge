import { generateReceipt, formatReceipt, validateReceipt } from '../core/receipt';
import { createInvoice } from '../core/invoice';
import { processPayment } from '../core/payment';
import { PaymentMethod, ValidationError } from '../types';

describe('Receipt Test', () => {
  describe('generateReceipt', () => {
    test('should generate a valid receipt', () => {
      const invoice = createInvoice(
        [
          { description: 'Monthly Fee', quantity: 1, unitPrice: 500.0 },
          { description: 'Activity Fee', quantity: 2, unitPrice: 25.5 }
        ],
        0.07
      );

      const result = processPayment(invoice, 300.0, PaymentMethod.CASH);
      const receipt = result.receipt!;

      expect(receipt.id).toBeDefined();
      expect(receipt.paymentId).toBe(result.payment?.id);
      expect(receipt.receiptNumber).toBeDefined();
      expect(receipt.receiptDate).toBeInstanceOf(Date);
      expect(receipt.totalPaid).toBe(300.0);
      expect(receipt.remainingBalance).toBe(289.57); // 589.57 - 300
      expect(receipt.items).toHaveLength(2);
    });

    test('should generate receipt with correct item details', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 2, unitPrice: 50.0 }],
        0.07
      );

      const result = processPayment(invoice, 107.0, PaymentMethod.CASH);
      const receipt = result.receipt!;

      expect(receipt.items[0].description).toBe('Service');
      expect(receipt.items[0].quantity).toBe(2);
      expect(receipt.items[0].unitPrice).toBe(50.0);
      expect(receipt.items[0].lineTotal).toBe(100.0);
      expect(receipt.items[0].taxAmount).toBe(7.0);
      expect(receipt.items[0].totalWithTax).toBe(107.0);
    });

    test('should show zero remaining balance for full payment', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      const result = processPayment(invoice, 107.0, PaymentMethod.CASH);
      const receipt = result.receipt!;

      expect(receipt.totalPaid).toBe(107.0);
      expect(receipt.remainingBalance).toBe(0);
    });

    test('should show negative balance for overpayment', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      const result = processPayment(invoice, 200.0, PaymentMethod.CASH);
      const receipt = result.receipt!;

      expect(receipt.totalPaid).toBe(200.0);
      expect(receipt.remainingBalance).toBe(-93.0); // 107 - 200
    });

    test('should throw error if payment and invoice IDs do not match', () => {
      const invoice1 = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      const result = processPayment(invoice1, 50.0, PaymentMethod.CASH);
      const payment = result.payment!;
      
      // Create a different invoice
      const invoice2 = createInvoice(
        [{ description: 'Other Service', quantity: 1, unitPrice: 200.0 }],
        0.07
      );

      expect(() => generateReceipt(payment, invoice2))
        .toThrow(ValidationError);
    });
  });

  describe('formatReceipt', () => {
    test('should format receipt as readable text', () => {
      const invoice = createInvoice(
        [{ description: 'Monthly Fee', quantity: 1, unitPrice: 500.0 }],
        0.07
      );

      const result = processPayment(invoice, 300.0, PaymentMethod.CASH);
      const formatted = formatReceipt(result.receipt!, result.payment!, invoice);

      //console.log(formatted);

      expect(formatted).toContain('PAYMENT RECEIPT');
      expect(formatted).toContain('Monthly Fee');
      expect(formatted).toContain('$500.00');
      expect(formatted).toContain('$300.00');
      expect(formatted).toContain(result.receipt!.receiptNumber);
      expect(formatted).toContain(invoice.invoiceNumber);
    });

    test('should show overpayment in formatted receipt', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      const result = processPayment(invoice, 200.0, PaymentMethod.CASH);
      const formatted = formatReceipt(result.receipt!, result.payment!, invoice);

      expect(formatted).toContain('Overpayment');
      expect(formatted).toContain('$93.00');
    });

    test('should include payment method in formatted receipt', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      const result = processPayment(invoice, 107.0, PaymentMethod.BANK_TRANSFER);
      const formatted = formatReceipt(result.receipt!, result.payment!, invoice);

      expect(formatted).toContain('BANK_TRANSFER');
    });

    test('should include all items in formatted receipt', () => {
      const invoice = createInvoice(
        [
          { description: 'Item 1', quantity: 1, unitPrice: 100.0 },
          { description: 'Item 2', quantity: 2, unitPrice: 50.0 },
          { description: 'Item 3', quantity: 3, unitPrice: 25.0 }
        ],
        0.07
      );

      const result = processPayment(invoice, 100.0, PaymentMethod.CASH);
      const formatted = formatReceipt(result.receipt!, result.payment!, invoice);

      expect(formatted).toContain('Item 1');
      expect(formatted).toContain('Item 2');
      expect(formatted).toContain('Item 3');
    });
  });

  describe('validateReceipt', () => {
    test('should validate correct receipt', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      const result = processPayment(invoice, 50.0, PaymentMethod.CASH);
      
      expect(() => 
        validateReceipt(result.receipt!, result.payment!, result.invoice!)
      ).not.toThrow();
    });

    test('should throw error if receipt payment ID does not match', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      const result = processPayment(invoice, 50.0, PaymentMethod.CASH);
      const receipt = result.receipt!;
      const payment = { ...result.payment!, id: 'fake-id' };

      expect(() => validateReceipt(receipt, payment, result.invoice!))
        .toThrow(ValidationError);
    });

    test('should throw error if payment invoice ID does not match', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      const result = processPayment(invoice, 50.0, PaymentMethod.CASH);
      const payment = { ...result.payment!, invoiceId: 'fake-id' };

      expect(() => validateReceipt(result.receipt!, payment, result.invoice!))
        .toThrow(ValidationError);
    });

    test('should throw error if receipt total does not match payment amount', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      const result = processPayment(invoice, 50.0, PaymentMethod.CASH);
      const receipt = { ...result.receipt!, totalPaid: 75.0 };

      expect(() => validateReceipt(receipt, result.payment!, result.invoice!))
        .toThrow(ValidationError);
    });
  });
});
