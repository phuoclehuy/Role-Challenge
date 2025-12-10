import {
  createInvoice,
  processPayment,
  processMultiplePayments,
  formatReceipt,
  PaymentMethod,
  InvoiceStatus
} from '../index';

describe('Integration Tests', () => {
  describe('Scenario 1: Basic Invoice Calculation', () => {
    test('should match expected calculation from requirements', () => {
      const items = [
        { description: 'Monthly Fee', quantity: 1, unitPrice: 500.0 },
        { description: 'Activity Fee', quantity: 2, unitPrice: 25.5 }
      ];
      const taxRate = 0.07; // 7% GST

      const invoice = createInvoice(items, taxRate);

      // Expected results from requirements:
      // Subtotal: 551.00
      // Tax: 38.57
      // Total: 589.57
      expect(invoice.items.reduce((sum, item) => sum + item.lineTotal, 0)).toBe(551.0);
      expect(invoice.totalTax).toBe(38.57);
      expect(invoice.totalAmount).toBe(589.57);
      expect(invoice.outstandingAmount).toBe(589.57);
    });
  });

  describe('Scenario 2: Partial and Multiple Payments', () => {
    test('should handle partial payment followed by full payment', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 1000.0 }],
        0.07
      );

      // Initial state
      expect(invoice.totalAmount).toBe(1070.0);
      expect(invoice.outstandingAmount).toBe(1070.0);

      // First payment: $300 cash
      const result1 = processPayment(invoice, 300.0, PaymentMethod.CASH);
      expect(result1.success).toBe(true);
      expect(result1.invoice?.outstandingAmount).toBe(770.0);
      expect(result1.invoice?.status).toBe(InvoiceStatus.PARTIALLY_PAID);

      // Second payment: $750 bank transfer
      const result2 = processPayment(result1.invoice!, 750.0, PaymentMethod.BANK_TRANSFER);
      expect(result2.success).toBe(true);
      expect(result2.invoice?.outstandingAmount).toBe(20.0);
      expect(result2.invoice?.status).toBe(InvoiceStatus.PARTIALLY_PAID);
    });

    test('should handle overpayment scenario', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 1000.0 }],
        0 // tax rate 0 for simplicity
      );

      const payments = [
        { amount: 300.0, method: PaymentMethod.CASH },
        { amount: 750.0, method: PaymentMethod.BANK_TRANSFER }
      ];

      const results = processMultiplePayments(invoice, payments);

      // console.dir(results,{depth:null});

      // After payment1: outstanding = 700
      expect(results[0].invoice?.outstandingAmount).toBe(700.0); // 1000 - 300
      
      // After payment2: outstanding = -50 (Overpayment detected)
      expect(results[1].invoice?.outstandingAmount).toBe(-50);
      expect(results[1].invoice?.status).toBe(InvoiceStatus.OVERPAID);
    });
  });

  describe('Scenario 3: Edge Cases', () => {
    test('should throw  error for zero-amount invoice items', () => {
      expect(() => {
        createInvoice(
          [{ description: 'Service', quantity: 1, unitPrice: 0.0 }],
          0.07
        );
      }).toThrow();
    });

    test('should reject negative amounts', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      const result = processPayment(invoice, -50.0, PaymentMethod.CASH);
      expect(result.success).toBe(false);
      expect(result.message).toContain('failed');
    });

    test('should handle very large amounts', () => {
      const invoice = createInvoice(
        [{ description: 'Enterprise Service', quantity: 1, unitPrice: 999999.99 }],
        0.07
      );

      expect(invoice.totalAmount).toBe(1069999.99);

      const result = processPayment(invoice, 1069999.99, PaymentMethod.BANK_TRANSFER);
      expect(result.success).toBe(true);
      expect(result.invoice?.status).toBe(InvoiceStatus.PAID);
    });

    test('should handle multiple payments for same invoice', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 1000.0 }],
        0.07
      );

      const payments = [
        { amount: 200.0, method: PaymentMethod.CASH },
        { amount: 200.0, method: PaymentMethod.CASH },
        { amount: 200.0, method: PaymentMethod.CASH },
        { amount: 200.0, method: PaymentMethod.CASH },
        { amount: 270.0, method: PaymentMethod.CASH }
      ];

      const results = processMultiplePayments(invoice, payments);

      expect(results).toHaveLength(5);
      expect(results[4].invoice?.status).toBe(InvoiceStatus.PAID);
      expect(results[4].invoice?.outstandingAmount).toBe(0);
    });

    test('should maintain accuracy with many small transactions', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 10.0 }],
        0.07
      );

      const payments = Array(10).fill({ amount: 1.0, method: PaymentMethod.CASH });
      payments.push({ amount: 0.7, method: PaymentMethod.CASH });

      const results = processMultiplePayments(invoice, payments);

      expect(results[results.length - 1].invoice?.status).toBe(InvoiceStatus.PAID);
      expect(results[results.length - 1].invoice?.outstandingAmount).toBe(0);
    });
  });

  describe('Complete Payment Flow', () => {
    test('should demonstrate full end-to-end payment flow', () => {
      // 1. Create invoice
      const items = [
        { description: 'Consulting Services', quantity: 10, unitPrice: 150.0 },
        { description: 'Materials', quantity: 5, unitPrice: 45.0 }
      ];
      const invoice = createInvoice(items, 0.07);

      expect(invoice.status).toBe(InvoiceStatus.OPEN);
      expect(invoice.totalAmount).toBe(1845.75); // (1500 + 225) * 1.07 = 1725 * 1.07 = 1845.75

      // 2. Process first payment (partial)
      const payment1 = processPayment(invoice, 1000.0, PaymentMethod.BANK_TRANSFER);
      expect(payment1.success).toBe(true);
      expect(payment1.invoice?.status).toBe(InvoiceStatus.PARTIALLY_PAID);
      expect(payment1.invoice?.outstandingAmount).toBe(845.75); // 1845.75 - 1000

      // 3. Generate and verify first receipt
      expect(payment1.receipt).toBeDefined();
      expect(payment1.receipt?.totalPaid).toBe(1000.0);
      expect(payment1.receipt?.remainingBalance).toBe(845.75); // 1845.75 - 1000

      // 4. Format receipt
      const formattedReceipt = formatReceipt(
        payment1.receipt!,
        payment1.payment!,
        payment1.invoice!
      );
      expect(formattedReceipt).toContain('PAYMENT RECEIPT');
      expect(formattedReceipt).toContain('$1000.00');

      // 5. Process second payment (final)
      const payment2 = processPayment(
        payment1.invoice!,
        845.75,
        PaymentMethod.CREDIT_CARD
      );
      expect(payment2.success).toBe(true);
      expect(payment2.invoice?.status).toBe(InvoiceStatus.PAID);
      expect(payment2.invoice?.outstandingAmount).toBe(0);

      // 6. Verify both payments have unique references
      expect(payment1.payment?.referenceNumber).not.toBe(payment2.payment?.referenceNumber);
    });

    test('should handle payment with receipt validation', () => {
      const invoice = createInvoice(
        [{ description: 'Product', quantity: 1, unitPrice: 500.0 }],
        0.07
      );

      const result = processPayment(invoice, 535.0, PaymentMethod.CASH);

      expect(result.success).toBe(true);
      expect(result.receipt).toBeDefined();
      expect(result.receipt?.items).toHaveLength(1);
      expect(result.receipt?.items[0].description).toBe('Product');
      expect(result.receipt?.items[0].totalWithTax).toBe(535.0);
    });
  });

  describe('Business Rules Validation', () => {
    test('should not accept payment for cancelled invoice', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      invoice.status = InvoiceStatus.CANCELLED;

      const result = processPayment(invoice, 107.0, PaymentMethod.CASH);

      expect(result.success).toBe(false);
      expect(result.message).toContain('cancelled');
    });

    test('should not accept payment for draft invoice', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      invoice.status = InvoiceStatus.DRAFT;

      const result = processPayment(invoice, 107.0, PaymentMethod.CASH);

      expect(result.success).toBe(false);
      expect(result.message).toContain('draft');
    });

    test('should track payment method correctly', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );

      const methods = [
        PaymentMethod.CASH,
        PaymentMethod.BANK_TRANSFER,
        PaymentMethod.CREDIT_CARD,
        PaymentMethod.DEBIT_CARD
      ];

      methods.forEach(method => {
        const freshInvoice = createInvoice(
          [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
          0.07
        );
        const result = processPayment(freshInvoice, 107.0, method);
        expect(result.payment?.paymentMethod).toBe(method);
      });
    });
  });
});
