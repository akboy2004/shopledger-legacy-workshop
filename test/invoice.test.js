var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var orders = require('../lib/orders');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

function mixedCart() {
  return [
    { id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 3 },
    { id: 2, name: 'Butter', hsn: '0405', price: 200, qty: 1 }
  ];
}

test('checkout apportions SAVE10 before applying the 5% and 12% HSN slabs', function () {
  assert.deepEqual(pricing.computeTotals(mixedCart(), 'SAVE10'), {
    subtotal: 500, discount: 50, taxable: 450, tax: 35.1,
    cgst: 17.55, sgst: 17.55, total: 485.1,
    lines: [
      { id: 1, name: 'Rice', hsn: '1006', gstPercent: 5,
        gross: 300, discount: 30, taxable: 270, tax: 13.5, net: 283.5 },
      { id: 2, name: 'Butter', hsn: '0405', gstPercent: 12,
        gross: 200, discount: 20, taxable: 180, tax: 21.6, net: 201.6 }
    ]
  });
});

test('mixed-slab invoice reconciles discounted GST with the stored order', function () {
  var items = mixedCart();
  var db = { orders: [], nextOrderId: 1 };
  var totals = pricing.computeTotals(items, 'SAVE10');
  orders.add(db, { ...totals, items: items, coupon: 'SAVE10' });
  var order = orders.get(db, 1);
  assert.equal(order.total, 485.1);
  var figures = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures, {
    subtotal: 500, discount: 50, tax: 35.1, cgst: 17.55, sgst: 17.55, total: 485.1,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 3, price: 100, gstPercent: 5, line: 300, lineTax: 13.5 },
      { name: 'Butter', sku: '-', hsn: '0405', qty: 1, price: 200, gstPercent: 12, line: 200, lineTax: 21.6 }
    ]
  });
  var html = invoice.render(order);
  assert.match(html, /Invoice Total<\/td><td class="r">₹485\.10/);
  assert.match(html, /Total GST\)<\/td><td class="r">₹35\.10/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  var report = reports.getGstReconciliation(db);
  assert.equal(report.mismatchCount, 0);
  assert.equal(report.rows[0].delta, 0);
});

test('18% invoice matches checkout GST and discount', function () {
  var items = [{ name: 'Tea', hsn: '0902', price: 500, qty: 1 }];
  var billed = pricing.computeTotals(items, 'SAVE10');
  var order = { ...billed, items: items, coupon: 'SAVE10' };
  var printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual([billed.total, billed.tax, billed.discount], [531, 81, 50]);
  assert.deepEqual([printed.total, printed.tax, printed.discount], [531, 81, 50]);
  assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
  var report = reports.getGstReconciliation({ orders: [order] });
  assert.equal(report.rows[0].matched, true);
  assert.equal(report.totalDelta, 0);
});

test('invoice honours decimal, zero and percentage GST overrides', function () {
  for (var [gstRate, expectedTax] of [[0.05, 5], [0, 0], [5, 5]]) {
    var items = [{ price: 100, qty: 1, gstRate: gstRate }];
    assert.equal(pricing.computeTotals(items).tax, expectedTax);
    assert.equal(invoice.computeInvoiceFigures({ items: items }).tax, expectedTax);
  }
});

test('invoice honours coupon caps, minimums and expiry', function () {
  for (var [coupon, price, expectedDiscount] of [
    ['SAVE10', 2000, 150],
    ['FLAT50', 20, 0],
    ['DIWALI20', 1000, 0]
  ]) {
    var items = [{ price: price, qty: 1 }];
    assert.equal(pricing.computeTotals(items, coupon).discount, expectedDiscount);
    assert.equal(invoice.computeInvoiceFigures({ items: items, coupon: coupon }).discount, expectedDiscount);
  }
});

test('invoice sums rounded line GST before splitting tax', function () {
  var items = [{ price: 0.03, qty: 1 }, { price: 0.03, qty: 1 }];
  var billed = pricing.computeTotals(items);
  var printed = invoice.computeInvoiceFigures({ items: items });
  assert.deepEqual([billed.tax, billed.cgst, billed.sgst, billed.total], [0.02, 0.01, 0.01, 0.08]);
  assert.deepEqual(printed.rows.map(function (row) { return row.lineTax; }), [0.01, 0.01]);
  assert.deepEqual([printed.tax, printed.cgst, printed.sgst, printed.total], [0.02, 0.01, 0.01, 0.08]);
});

test('printed invoice matches checkout for the mixed-slab SAVE10 purchase', function () {
  var figures = invoice.computeInvoiceFigures({ items: mixedCart(), coupon: 'SAVE10' });
  assert.deepEqual({ total: figures.total, gst: figures.tax }, { total: 485.1, gst: 35.1 });
});
