import {
  roundCurrency,
  generateReferenceNumber,
  generateInvoiceNumber,
  generateReceiptNumber,

} from '../utils';

describe('Utility Functions', () => {
  describe('roundCurrency', () => {
    test('should round to 2 decimal places', () => {
      expect(roundCurrency(10.123)).toBe(10.12);
      expect(roundCurrency(10.126)).toBe(10.13);
      expect(roundCurrency(10.125)).toBe(10.13);
    });

    test('should handle whole numbers', () => {
      expect(roundCurrency(10)).toBe(10);
      expect(roundCurrency(100.0)).toBe(100);
    });

    test('should handle very small numbers', () => {
      expect(roundCurrency(0.001)).toBe(0);
      expect(roundCurrency(0.005)).toBe(0.01);
    });

    test('should handle negative numbers', () => {
      expect(roundCurrency(-10.126)).toBe(-10.13);
      expect(roundCurrency(-10.123)).toBe(-10.12);
    });
  });

  describe('generateReferenceNumber', () => {
    test('should generate unique reference numbers', () => {
      const ref1 = generateReferenceNumber();
      const ref2 = generateReferenceNumber();
      
      expect(ref1).toBeDefined();
      expect(ref2).toBeDefined();
      expect(ref1).not.toBe(ref2);
    });

    test('should use custom prefix', () => {
      const ref = generateReferenceNumber('CUSTOM');
      expect(ref).toMatch(/^CUSTOM-/);
    });

    test('should use default prefix', () => {
      const ref = generateReferenceNumber();
      expect(ref).toMatch(/^PAY-/);
    });
  });

  describe('generateInvoiceNumber', () => {
    test('should generate unique invoice numbers', () => {
      const inv1 = generateInvoiceNumber();
      const inv2 = generateInvoiceNumber();
      
      expect(inv1).not.toBe(inv2);
    });

    test('should use INV prefix by default', () => {
      const inv = generateInvoiceNumber();
      expect(inv).toMatch(/^INV-/);
    });
  });

  describe('generateReceiptNumber', () => {
    test('should generate unique receipt numbers', () => {
      const rcp1 = generateReceiptNumber();
      const rcp2 = generateReceiptNumber();
      
      expect(rcp1).not.toBe(rcp2);
    });

    test('should use RCP prefix by default', () => {
      const rcp = generateReceiptNumber();
      expect(rcp).toMatch(/^RCP-/);
    });
  });
});
