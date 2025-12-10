import {
  processPayment,
  createPendingPayment,
  updatePaymentStatus,
  processMultiplePayments
} from '../core/payment';
import { createInvoice } from '../core/invoice';
import {
  PaymentMethod,
  PaymentStatus,
  InvoiceStatus,
  ValidationError
} from '../types';

describe('Payment Test', () => {
  describe('processPayment', () => {
    test('should process a full payment successfully', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      
      const result = processPayment(invoice, 107.0, PaymentMethod.CASH);
      // console.dir(result,{depth:null});

      expect(result.success).toBe(true);
      expect(result.payment).toBeDefined();
      expect(result.payment?.amount).toBe(107.0);
      expect(result.payment?.paymentMethod).toBe(PaymentMethod.CASH);
      expect(result.invoice?.outstandingAmount).toBe(0);
      expect(result.invoice?.status).toBe(InvoiceStatus.PAID);
      expect(result.receipt).toBeDefined();
      expect(result.message).toContain('fully paid');
    });

    test('should process a partial payment successfully', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 1000.0 }],
        0.07
      );
      
      const result = processPayment(invoice, 300.0, PaymentMethod.CASH);

      expect(result.success).toBe(true);
      expect(result.payment?.amount).toBe(300.0);
      expect(result.invoice?.outstandingAmount).toBe(770.0); // 1070 - 300
      expect(result.invoice?.status).toBe(InvoiceStatus.PARTIALLY_PAID);
      expect(result.message).toContain('Partial payment');
      expect(result.message).toContain('770.00');
    });

    test('should handle overpayment scenario', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      
      const result = processPayment(invoice, 200.0, PaymentMethod.BANK_TRANSFER);

      expect(result.success).toBe(true);
      expect(result.invoice?.outstandingAmount).toBe(-93.0); // 107 - 200
      expect(result.invoice?.status).toBe(InvoiceStatus.OVERPAID);
      expect(result.message).toContain('Overpayment');
      expect(result.message).toContain('93.00');
    });

    test('should handle multiple payment methods', () => {
      const methods = [
        PaymentMethod.CASH,
        PaymentMethod.BANK_TRANSFER,
        PaymentMethod.CREDIT_CARD,
        PaymentMethod.DEBIT_CARD
      ];

      methods.forEach(method => {
        const invoice = createInvoice(
          [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
          0.07
        );
        const result = processPayment(invoice, 107.0, method);
        expect(result.success).toBe(true);
        expect(result.payment?.paymentMethod).toBe(method);
      });
    });

    test('should fail for zero payment amount', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      
      const result = processPayment(invoice, 0, PaymentMethod.CASH);

      //console.dir(result,{depth:null}); // Payment failed: Payment amount must be greater than zero

      expect(result.success).toBe(false);
      expect(result.message).toContain('Payment failed');
    });

    test('should fail for negative payment amount', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      
      const result = processPayment(invoice, -50, PaymentMethod.CASH);

      expect(result.success).toBe(false);
      expect(result.message).toContain('Payment failed');
    });

    test('should fail for cancelled invoice', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      invoice.status = InvoiceStatus.CANCELLED;
      
      const result = processPayment(invoice, 107.0, PaymentMethod.CASH);

      expect(result.success).toBe(false);
      expect(result.message).toContain('cancelled');
    });

    test('should fail for draft invoice', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      invoice.status = InvoiceStatus.DRAFT;
      
      const result = processPayment(invoice, 107.0, PaymentMethod.CASH);

      expect(result.success).toBe(false);
      expect(result.message).toContain('draft');
    });

    test('should generate unique payment reference', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      
      const result1 = processPayment(invoice, 50.0, PaymentMethod.CASH);
      const result2 = processPayment(invoice, 50.0, PaymentMethod.CASH);

      expect(result1.payment?.referenceNumber).toBeDefined();
      expect(result2.payment?.referenceNumber).toBeDefined();
      expect(result1.payment?.referenceNumber).not.toBe(result2.payment?.referenceNumber);
    });

    test('should use custom payment date if provided', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      const customDate = new Date('2024-06-15');
      
      const result = processPayment(invoice, 107.0, PaymentMethod.CASH, customDate);

      expect(result.payment?.paymentDate).toEqual(customDate);
    });
  });

  describe('createPendingPayment', () => {
    test('should create a pending payment', () => {
      const payment = createPendingPayment('inv-123', 100.0, PaymentMethod.CASH);

      expect(payment.id).toBeDefined();
      expect(payment.invoiceId).toBe('inv-123');
      expect(payment.amount).toBe(100.0);
      expect(payment.paymentMethod).toBe(PaymentMethod.CASH);
      expect(payment.status).toBe(PaymentStatus.PENDING);
      expect(payment.referenceNumber).toBeDefined();
    });

    test('should throw error for invalid amount', () => {
      expect(() => createPendingPayment('inv-123', -100, PaymentMethod.CASH))
        .toThrow(ValidationError);
    });
  });

  describe('updatePaymentStatus', () => {
    test('should update payment status', () => {
      const payment = createPendingPayment('inv-123', 100.0, PaymentMethod.CASH);
      
      const updated = updatePaymentStatus(payment, PaymentStatus.COMPLETED);

      expect(updated.status).toBe(PaymentStatus.COMPLETED);
      expect(updated.id).toBe(payment.id);
    });

    test('should handle status transitions', () => {
      let payment = createPendingPayment('inv-123', 100.0, PaymentMethod.CASH);
      
      payment = updatePaymentStatus(payment, PaymentStatus.COMPLETED);
      expect(payment.status).toBe(PaymentStatus.COMPLETED);
      
      payment = updatePaymentStatus(payment, PaymentStatus.REFUNDED);
      expect(payment.status).toBe(PaymentStatus.REFUNDED);
    });
  });

  describe('processMultiplePayments', () => {
    test('should process multiple payments in sequence', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 1000.0 }],
        0.07
      );
      
      const payments = [
        { amount: 300.0, method: PaymentMethod.CASH },
        { amount: 750.0, method: PaymentMethod.BANK_TRANSFER }
      ];
      
      const results = processMultiplePayments(invoice, payments);

      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[0].invoice?.outstandingAmount).toBe(770.0); // 1070 - 300
      expect(results[1].success).toBe(true);
      expect(results[1].invoice?.outstandingAmount).toBe(20.0); // 770 - 750
    });

    test('should handle overpayment in multiple payments', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 1000.0 }],
        0.07
      );
      
      const payments = [
        { amount: 300.0, method: PaymentMethod.CASH },
        { amount: 750.0, method: PaymentMethod.BANK_TRANSFER },
        { amount: 100.0, method: PaymentMethod.CREDIT_CARD }
      ];
      
      const results = processMultiplePayments(invoice, payments);

      expect(results).toHaveLength(3);
      expect(results[2].invoice?.status).toBe(InvoiceStatus.OVERPAID);
      expect(results[2].invoice?.outstandingAmount).toBe(-80.0); // 20 - 100
    });

    test('should stop on payment failure', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 1000.0 }],
        0.07
      );
      
      const payments = [
        { amount: 300.0, method: PaymentMethod.CASH },
        { amount: -50.0, method: PaymentMethod.BANK_TRANSFER }, // Invalid
        { amount: 100.0, method: PaymentMethod.CREDIT_CARD }
      ];
      
      const results = processMultiplePayments(invoice, payments);

      expect(results).toHaveLength(2); // Should stop after second payment fails
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
    });
  });

  describe('Edge Cases', () => {
    test('should handle very large payment amounts', () => {
      const invoice = createInvoice(
        [{ description: 'Large Service', quantity: 1, unitPrice: 999999.99 }],
        0.07
      );
      
      const result = processPayment(invoice, 1069999.99, PaymentMethod.BANK_TRANSFER);

      // console.dir(result,{depth:null});

      expect(result.success).toBe(true);
      expect(result.invoice?.status).toBe(InvoiceStatus.PAID);
    });

    test('should handle payment with many decimal places', () => {
      const invoice = createInvoice(
        [{ description: 'Service', quantity: 1, unitPrice: 100.0 }],
        0.07
      );
      
      const result = processPayment(invoice, 107.999999, PaymentMethod.CASH);

      expect(result.success).toBe(true);
      expect(result.payment?.amount).toBe(107.999999);
    });
  });
});
