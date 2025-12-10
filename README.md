# Payment Processing System

A comprehensive TypeScript-based payment processing system with invoice management, payment handling, and receipt generation. Built with **Zod** for robust runtime validation and type safety.

**Candidate:** Le Huy Phuoc

## Overview

This system provides a complete solution for handling billing operations including:

- **Invoice Generation**: Creating itemized bills with automatic tax calculations
- **Payment Processing**: Handling multiple payment methods with validation
- **Receipt Management**: Generating detailed payment confirmations
- **Schema-First Validation**: Using Zod for runtime type checking and validation

## Quick Start

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Installation

```bash
# Install dependencies
npm install

# Build the project
npm run build

# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Run example demonstrations
npm run examples
```

## Usage Examples

### Example 1: Basic Invoice Calculation

```typescript
import { createInvoice } from './src/core/invoice';
import { InvoiceItemInput } from './src/types.zod';

const items: InvoiceItemInput[] = [
  { description: 'Monthly Fee', quantity: 1, unitPrice: 500.00 },
  { description: 'Activity Fee', quantity: 2, unitPrice: 25.50 }
];

const taxRate = 0.07; // 7% GST

const invoice = createInvoice(items, taxRate);

console.log(`Subtotal: $${invoice.items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)}`);
// Output: Subtotal: $551.00

console.log(`Tax: $${invoice.totalTax.toFixed(2)}`);
// Output: Tax: $38.57

console.log(`Total: $${invoice.totalAmount.toFixed(2)}`);
// Output: Total: $589.57
```

### Example 2: Processing a Payment

```typescript
import { createInvoice } from './src/core/invoice';
import { processPayment } from './src/core/payment';
import { PaymentMethod } from './src/types.zod';

// Create invoice
const invoice = createInvoice(
  [{ description: 'Service', quantity: 1, unitPrice: 1000.00 }],
  0.07
);

// Process payment
const result = processPayment(invoice, 300.00, PaymentMethod.CASH);

if (result.success) {
  console.log(result.message);
  // Output: Partial payment processed. Outstanding: 770.00.
  
  console.log(`Payment Reference: ${result.payment?.referenceNumber}`);
  console.log(`Outstanding: $${result.invoice?.outstandingAmount.toFixed(2)}`);
  // Output: Outstanding: $770.00
}
```

### Example 3: Multiple Payments

```typescript
import { createInvoice } from './src/core/invoice';
import { processMultiplePayments } from './src/core/payment';
import { PaymentMethod } from './src/types.zod';

const invoice = createInvoice(
  [{ description: 'Service', quantity: 1, unitPrice: 1000.00 }],
  0.07
);

const payments = [
  { amount: 300.00, method: PaymentMethod.CASH },
  { amount: 750.00, method: PaymentMethod.BANK_TRANSFER }
];

const results = processMultiplePayments(invoice, payments);

results.forEach((result, index) => {
  console.log(`Payment ${index + 1}: ${result.message}`);
  console.log(`Remaining: $${result.invoice?.outstandingAmount.toFixed(2)}`);
});
```

**Output:**
```
Payment 1: Partial payment processed. Outstanding: 770.00.
Remaining: $770.00
Payment 2: Partial payment processed. Outstanding: 20.00.
Remaining: $20.00
```

### Example 4: Receipt Generation and Formatting

```typescript
import { createInvoice } from './src/core/invoice';
import { processPayment } from './src/core/payment';
import { formatReceipt } from './src/core/receipt';
import { PaymentMethod } from './src/types.zod';

const invoice = createInvoice(
  [{ description: 'Monthly Fee', quantity: 1, unitPrice: 500.00 }],
  0.07
);

const result = processPayment(invoice, 300.00, PaymentMethod.CASH);

if (result.success && result.receipt) {
  const formatted = formatReceipt(result.receipt, result.payment!, result.invoice!);
  console.log(formatted);
}
```

**Output:**
```
═══════════════════════════════════════════
              PAYMENT RECEIPT              
═══════════════════════════════════════════

Receipt Number:   RCP-1234567890-123
Receipt Date:     12/10/2025
Invoice Number:   INV-1234567890-456
Payment Reference: PAY-1234567890-789
Payment Method:   CASH

───────────────────────────────────────────
ITEMS
───────────────────────────────────────────
Monthly Fee
  Qty: 1 × $500.00 = $500.00
  Tax: $35.00
  Total: $535.00

───────────────────────────────────────────
PAYMENT SUMMARY
───────────────────────────────────────────
Invoice Total:    $535.00
Amount Paid:      $300.00
Remaining Balance: $235.00
═══════════════════════════════════════════
```

### Example 5: Handling Edge Cases and Validation

```typescript
import { createInvoice } from './src/core/invoice';
import { processPayment } from './src/core/payment';
import { PaymentMethod, ValidationError } from './src/types.zod';

// Overpayment scenario
const invoice = createInvoice(
  [{ description: 'Service', quantity: 1, unitPrice: 100.00 }],
  0.07
);

const result = processPayment(invoice, 200.00, PaymentMethod.BANK_TRANSFER);

if (result.success) {
  console.log(result.message);
  // Output: Payment processed successfully. Overpayment of 93.00 detected.
  
  console.log(`Status: ${result.invoice?.status}`);
  // Output: Status: overpaid
}

// Validation errors are caught and converted
try {
  const invalidResult = processPayment(invoice, -100, PaymentMethod.CASH);
  if (!invalidResult.success) {
    console.log('Payment failed:', invalidResult.message);
  }
} catch (error) {
  if (error instanceof ValidationError) {
    console.error('Validation error:', error.message);
  }
}
```

## Architecture

### Project Structure

```
src/
├── core/
│   ├── invoice.ts        # Invoice creation and management
│   ├── payment.ts        # Payment processing logic
│   └── receipt.ts        # Receipt generation
├── test/
│   ├── invoice.test.ts   # Invoice unit tests
│   ├── payment.test.ts   # Payment unit tests
│   ├── utils.test.ts     # Utility tests
│   ├── receipt.test.ts   # Receipt unit tests
│   └── integration.test.ts # Integration tests
├── types.ts              # Zod schemas and type definitions
├── utils.ts              # Utility functions
├── index.ts              # Main exports
└── examples.ts           # Usage examples
```

### Core Components

#### Type System (`types.ts`)

**Schema-First Approach with Zod:**
- Define validation schemas using Zod
- Infer TypeScript types from schemas using `z.infer<typeof Schema>`
- Runtime validation with descriptive error messages

**Key Schemas:**
```typescript
// Invoice Item Input Schema
export const InvoiceItemInputSchema = z.object({
  description: z.string().trim().min(1, "Description cannot be empty"),
  quantity: z.number().positive("Quantity must be greater than zero"),
  unitPrice: z.number().positive("Unit price must be greater than zero")
});

// Tax Rate Schema
export const TaxRateSchema = z.number()
  .nonnegative("Tax rate cannot be negative")
  .max(1, "Tax rate must be between 0 and 1 (e.g., 0.07 for 7%)");

// Payment Amount Schema
export const PaymentAmountSchema = z.number()
  .nonnegative("Payment amount cannot be negative");

// Type inference from schemas
export type InvoiceItemInput = z.infer<typeof InvoiceItemInputSchema>;
export type Invoice = z.infer<typeof InvoiceSchema>;
export type Payment = z.infer<typeof PaymentSchema>;
```

**Benefits:**
- Single source of truth for types and validation
- Automatic type inference
- Runtime type safety
- Clear, descriptive error messages
- Reduced boilerplate code

#### 2. Invoice Management (`core/invoice.ts`)

- `calculateInvoiceTotal()`: Calculates subtotal, tax, and total with Zod validation
- `createInvoice()`: Creates a new invoice with calculated totals
- `updateInvoiceStatus()`: Updates invoice status based on payment state
- `applyPaymentToInvoice()`: Applies a payment amount to an invoice

#### 3. Payment Processing (`core/payment.ts`)

- `processPayment()`: Main payment processing with Zod validation
- `createPendingPayment()`: Creates a pending payment record
- `processMultiplePayments()`: Handles multiple sequential payments
- `updatePaymentStatus()`: Updates payment status

#### 4. Receipt Generation (`core/receipt.ts`)

- `generateReceipt()`: Creates a detailed receipt for a payment
- `formatReceipt()`: Formats receipt for display/printing
- `validateReceipt()`: Validates receipt integrity

## Design Decisions

### 1. Schema-First Validation with Zod

**Decision:** Use Zod for runtime validation and type inference instead of manual validation functions.

**Reason:**
- **Type Safety**: Eliminates type/validation drift - one schema defines both
- **Developer Experience**: Clear, declarative validation with descriptive errors
- **Runtime Safety**: Validates data at boundaries, catching errors early

**Before (Manual Validation):**
```typescript
// ~200 lines of manual validation functions
function validatePositiveNumber(value: number, fieldName: string): void {
  if (typeof value !== 'number' || isNaN(value)) {
    throw new ValidationError(`${fieldName} must be a valid number`);
  }
  if (value < 0) {
    throw new ValidationError(`${fieldName} cannot be negative`);
  }
  // ... more checks
}
```

**After (Zod Schema):**
```typescript
// Concise schema with automatic validation
export const PaymentAmountSchema = z.number()
  .nonnegative("Payment amount cannot be negative");

// Type automatically inferred
PaymentAmountSchema.parse(amount); // Validates at runtime
```

### 2. Immutable State Updates

**Decision:** Invoice state is never mutated; all updates create new invoice objects.

**Reason:**
- **Predictability**: Functions don't have side effects
- **Testability**: Easier to test pure functions
- **Audit Trail**: Preserves payment history by maintaining invoice snapshots
- **Concurrency Safety**: Safe for future async operations

**Implementation:**
```typescript
export function applyPaymentToInvoice(invoice: Invoice, paymentAmount: number): Invoice {
  const newOutstanding = roundCurrency(invoice.outstandingAmount - paymentAmount);
  
  // Return new invoice object instead of mutating
  const updatedInvoice: Invoice = {
    ...invoice,
    outstandingAmount: newOutstanding,
    status: determineStatus(newOutstanding, invoice.totalAmount)
  };
  
  return updatedInvoice;
}
```

### 3. Currency Precision Handling

**Decision:** Use fixed 2-decimal precision with tolerance-based comparison.

**Reason:**
- **Financial Accuracy**: Matches standard currency representation
- **Floating Point Safety**: Tolerance handles JavaScript floating-point arithmetic issues
- **Consistency**: All calculations rounded at same precision point

**Implementation:**
```typescript
export function roundCurrency(amount: number): number {
  return Math.round(amount * 100) / 100;
}
```

### 4. Error Handling Strategy

**Decision:** Convert Zod errors to custom domain errors (`ValidationError`, `PaymentError`).

**Reason:**
- **API Consistency**: Consumers don't need to know about Zod
- **Domain Language**: Errors speak business domain, not validation library
- **Flexibility**: Can swap validation library without breaking API
- **Error Context**: Can add business-specific error handling

**Implementation:**
```typescript
try {
  PaymentAmountSchema.parse(paymentAmount);
} catch (error) {
  if (error instanceof z.ZodError) {
    throw new ValidationError(error.issues[0].message);
  }
  throw error;
}
```

### 5. Payment Result Pattern

**Decision:** Return result objects instead of throwing errors for payment failures.

**Reason:**
- **Expected Failures**: Payment failures are business scenarios, not exceptional cases
- **Rich Context**: Result objects carry full context (invoice state, receipt, messages)
- **Graceful Handling**: Callers can handle failures without try-catch
- **Flexibility**: Supports partial success scenarios

**Implementation:**
```typescript
export interface PaymentResult {
  success: boolean;
  payment?: Payment;
  invoice?: Invoice;
  receipt?: Receipt;
  message: string;
}

// Usage
const result = processPayment(invoice, amount, method);
if (result.success) {
  // Handle success with full context
} else {
  // Handle failure gracefully
  console.error(result.message);
}
```

## Trade-offs

### 1. Zod Runtime Overhead

**Trade-off:** Runtime validation adds computational cost compared to compile-time TypeScript checks.

**Impact:** 
- Small performance penalty on each validation
- Catches runtime errors that TypeScript can't (API data, user input)
- Worth it for financial system where data integrity is critical


### 2. No Persistence Layer

**Trade-off:** In-memory only - no database integration.

**Impact:**
- Data lost on process restart
- Not suitable for production without persistence
- Simpler architecture for demonstration
- Easier to test and understand
- Clear separation of concerns (business logic vs. data storage)


### 3. Single Tax Rate

**Trade-off:** Uniform tax rate for all items on an invoice.

**Impact:**
- Can't handle tax-exempt items or multiple tax rates
- Not suitable for complex jurisdictions
- Simpler calculations and testing
- Clear tax breakdown on receipts


### Test Scenarios

- Basic invoice calculation (Scenario 1)  
-  Partial and multiple payments (Scenario 2)  
-  Edge cases: zero amounts, negative values, large amounts (Scenario 3)  
-  Payment method validation  
-  Invoice status transitions  
-  Receipt generation and validation  
-  Error handling and validation  
-  Currency rounding accuracy  

## Known Limitations & Assumptions

### Assumptions

1. **Tax is applied uniformly**: All items use the same tax rate
2. **Single currency**: No multi-currency support
3. **Tax-inclusive pricing**: Tax calculated on top of item prices
4. **Sequential payments**: Payments processed in order received
5. **No payment gateway**: Mock payment processing only

### Limitations

1. **No persistence**: Data stored in memory only
2. **No audit trail**: Payment history not maintained across restarts
3. **No payment reversals**: Refund status tracked but not functionally implemented
4. **No discounts**: Coupon or promotional pricing not supported
5. **Simple tax model**: Single-rate only, no tax-exempt items
6. **Synchronous only**: No async operations for external services
7. **No concurrency control**: Not designed for concurrent access