import {
  createInvoice,
  processPayment,
  processMultiplePayments,
  formatReceipt,
  PaymentMethod,
  InvoiceItemInput
} from './index';

console.log('═══════════════════════════════════════════════════════');
console.log('   PAYMENT PROCESSING SYSTEM - EXAMPLE USAGE');
console.log('═══════════════════════════════════════════════════════\n');

// ============================================================================
// Example 1: Basic Invoice Calculation
// ============================================================================
console.log('EXAMPLE 1: Basic Invoice Calculation');
console.log('───────────────────────────────────────────────────────\n');

const items: InvoiceItemInput[] = [
  { description: 'Monthly Fee', quantity: 1, unitPrice: 500.00 },
  { description: 'Activity Fee', quantity: 2, unitPrice: 25.50 }
];

const taxRate = 0.07; // 7% GST

const invoice1 = createInvoice(items, taxRate);

console.log('Invoice Details:');
console.log(`Invoice Number: ${invoice1.invoiceNumber}`);
console.log(`Invoice Date: ${invoice1.invoiceDate.toLocaleDateString()}\n`);

console.log('Items:');
invoice1.items.forEach(item => {
  console.log(`  ${item.description}`);
  console.log(`    Qty: ${item.quantity} × $${item.unitPrice.toFixed(2)} = $${item.lineTotal.toFixed(2)}`);
  console.log(`    Tax (${(item.taxRate * 100)}%): $${item.taxAmount.toFixed(2)}\n`);
});

const subtotal = invoice1.items.reduce((sum, item) => sum + item.lineTotal, 0);
console.log(`Subtotal: $${subtotal.toFixed(2)}`);
console.log(`Tax: $${invoice1.totalTax.toFixed(2)}`);
console.log(`Total: $${invoice1.totalAmount.toFixed(2)}`);
console.log(`Status: ${invoice1.status}\n`);

// ============================================================================
// Example 2: Partial Payment Processing
// ============================================================================
console.log('\nEXAMPLE 2: Partial Payment Processing');
console.log('───────────────────────────────────────────────────────\n');

const invoice2 = createInvoice(
  [{ description: 'Monthly Fee', quantity: 1, unitPrice: 1000.00 }],
  0.07
);

console.log(`Invoice Total: $${invoice2.totalAmount.toFixed(2)}\n`);

// First payment
console.log('Processing first payment: $300.00 (Cash)');
const payment1 = processPayment(invoice2, 300.00, PaymentMethod.CASH);

if (payment1.success) {
  console.log(`   Message: ${payment1.message}`);
  console.log(`   Payment Reference: ${payment1.payment?.referenceNumber}`);
  console.log(`   Remaining Balance: $${payment1.invoice?.outstandingAmount.toFixed(2)}`);
  console.log(`   Invoice Status: ${payment1.invoice?.status}\n`);
}

// Second payment
console.log('Processing second payment: $750.00 (Bank Transfer)');
const payment2 = processPayment(payment1.invoice!, 750.00, PaymentMethod.BANK_TRANSFER);

if (payment2.success) {
  console.log(`   Message: ${payment2.message}`);
  console.log(`   Payment Reference: ${payment2.payment?.referenceNumber}`);
  console.log(`   Remaining Balance: $${payment2.invoice?.outstandingAmount.toFixed(2)}`);
  console.log(`   Invoice Status: ${payment2.invoice?.status}\n`);
}

// ============================================================================
// Example 3: Multiple Payments at Once
// ============================================================================
console.log('\nEXAMPLE 3: Multiple Payments at Once');
console.log('───────────────────────────────────────────────────────\n');

const invoice3 = createInvoice(
  [{ description: 'Product Bundle', quantity: 1, unitPrice: 2000.00 }],
  0.07
);

console.log(`Invoice Total: $${invoice3.totalAmount.toFixed(2)}\n`);

const payments = [
  { amount: 500.00, method: PaymentMethod.CASH },
  { amount: 800.00, method: PaymentMethod.BANK_TRANSFER },
  { amount: 840.00, method: PaymentMethod.CREDIT_CARD }
];

console.log('Processing multiple payments:');
const results = processMultiplePayments(invoice3, payments);

results.forEach((result, index) => {
  console.log(`\nPayment ${index + 1}: $${payments[index].amount.toFixed(2)} (${payments[index].method})`);
  if (result.success) {
    console.log(`   Message: ${result.message}`);
    console.log(`   Remaining Balance: $${result.invoice?.outstandingAmount.toFixed(2)}`);
  } else {
    console.log(`   Message: ${result.message}`);
  }
});

// ============================================================================
// Example 4: Overpayment Scenario
// ============================================================================
console.log('\nEXAMPLE 4: Overpayment Scenario');
console.log('───────────────────────────────────────────────────────\n');

const invoice4 = createInvoice(
  [{ description: 'Service Fee', quantity: 1, unitPrice: 100.00 }],
  0.07
);

console.log(`Invoice Total: $${invoice4.totalAmount.toFixed(2)}\n`);

const overpayment = processPayment(invoice4, 200.00, PaymentMethod.BANK_TRANSFER);

if (overpayment.success) {
  console.log(`   Message: ${overpayment.message}`);
  console.log(`   Payment Amount: $${overpayment.payment?.amount.toFixed(2)}`);
  console.log(`   Invoice Total: $${invoice4.totalAmount.toFixed(2)}`);
  console.log(`   Balance: $${overpayment.invoice?.outstandingAmount.toFixed(2)}`);
  console.log(`   Status: ${overpayment.invoice?.status}`);
  const overpaymentAmount = Math.abs(overpayment.invoice?.outstandingAmount || 0);
  console.log(`   Overpayment Amount: $${overpaymentAmount.toFixed(2)}\n`);
}

// ============================================================================
// Example 5: Receipt Generation
// ============================================================================
console.log('\nEXAMPLE 5: Receipt Generation and Formatting');
console.log('───────────────────────────────────────────────────────\n');

const invoice5 = createInvoice(
  [
    { description: 'Premium Subscription', quantity: 1, unitPrice: 299.00 },
    { description: 'Setup Fee', quantity: 1, unitPrice: 50.00 }
  ],
  0.07
);

const fullPayment = processPayment(invoice5, invoice5.totalAmount, PaymentMethod.CREDIT_CARD);

if (fullPayment.success && fullPayment.receipt) {
  const formatted = formatReceipt(fullPayment.receipt, fullPayment.payment!, invoice5);
  console.log(formatted);
}

// ============================================================================
// Example 6: Error Handling
// ============================================================================
console.log('\nEXAMPLE 6: Error Handling');
console.log('───────────────────────────────────────────────────────\n');

const invoice6 = createInvoice(
  [{ description: 'Service', quantity: 1, unitPrice: 100.00 }],
  0.07
);

// Test 1: Negative payment
console.log('Test 1: Attempting negative payment...');
const negativePayment = processPayment(invoice6, -50.00, PaymentMethod.CASH);
console.log(`Result: ${negativePayment.success ? 'Success' : 'Failed'}`);
console.log(`Message: ${negativePayment.message}\n`);

// Test 2: Zero payment
console.log('Test 2: Attempting zero payment...');
const zeroPayment = processPayment(invoice6, 0, PaymentMethod.CASH);
console.log(`Result: ${zeroPayment.success ? 'Success' : 'Failed'}`);
console.log(`Message: ${zeroPayment.message}\n`);

// Test 3: Invalid invoice state
console.log('Test 3: Attempting payment on cancelled invoice...');
const cancelledInvoice = createInvoice(
  [{ description: 'Service', quantity: 1, unitPrice: 100.00 }],
  0.07
);
cancelledInvoice.status = 'cancelled' as any;
const cancelledPayment = processPayment(cancelledInvoice, 107.00, PaymentMethod.CASH);
console.log(`Result: ${cancelledPayment.success ? 'Success' : 'Failed'}`);
console.log(`Message: ${cancelledPayment.message}\n`);

// ============================================================================
// Example 7: Edge Cases
// ============================================================================
console.log('\nEXAMPLE 7: Edge Cases');
console.log('───────────────────────────────────────────────────────\n');

// Large amount
console.log('Test 1: Very large invoice amount...');
const largeInvoice = createInvoice(
  [{ description: 'Enterprise License', quantity: 1, unitPrice: 999999.99 }],
  0.07
);
console.log(`Invoice Total: $${largeInvoice.totalAmount.toFixed(2)}`);
console.log(`Status: Calculated successfully\n`);

// Zero-priced item
console.log('Test 2: Zero-priced invoice item...');
try {
const invoice = createInvoice(
  [{ description: 'Item', quantity: 1, unitPrice: 0.00 }],
  0.07
);
} catch (error) {
  console.log(`Message: ${(error as Error).message}\n`);
}

// Many small payments
console.log('Test 3: Many small payments (accuracy test)...');
const smallInvoice = createInvoice(
  [{ description: 'Service', quantity: 1, unitPrice: 10.00 }],
  0.07
);
const smallPayments = Array(10).fill({ amount: 1.00, method: PaymentMethod.CASH });
smallPayments.push({ amount: 0.7, method: PaymentMethod.CASH });
const smallResults = processMultiplePayments(smallInvoice, smallPayments);
const finalResult = smallResults[smallResults.length - 1];
console.log(`Total Payments Made: ${smallResults.length}`);
console.log(`Final Balance: $${finalResult.invoice?.outstandingAmount.toFixed(2)}`);
console.log(`Status: ${finalResult.invoice?.status}\n`);

// ============================================================================
console.log('\n═══════════════════════════════════════════════════════');
console.log('   END OF EXAMPLES');
console.log('═══════════════════════════════════════════════════════\n');
