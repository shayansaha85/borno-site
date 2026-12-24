// Run: node --test tests/order.test.js
const test = require('node:test');
const assert = require('node:assert');
const { orderMessage, orderRef, waLink, priceOf, saleOf, titleOf, cartTotal } = require('../assets/app.js');
const designs = require('../designs/designs.json');

test('every design has id, valid section, type and explicit price (no tier)', () => {
  for (const d of designs) {
    assert.match(d.id, /^D\d{3,}$/);
    assert.ok(['proverbs', 'heritage', 'cultural'].includes(d.section), d.id);
    assert.ok(['tshirt', 'hoodie'].includes(d.type), d.id);
    assert.strictEqual(d.tier, undefined, `${d.id} should not use tier`);
    assert.ok(priceOf(d) > 0, d.id);
    assert.ok(titleOf(d).length > 0, d.id);
  }
});

test('priceOf reads explicit price directly', () => {
  assert.strictEqual(priceOf({ id: 'D021', section: 'proverbs', type: 'tshirt', price: 799 }), 799);
  assert.strictEqual(priceOf({ id: 'D022', section: 'heritage', type: 'hoodie', price: '1299' }), 1299);
  assert.strictEqual(priceOf({ id: 'D023', section: 'cultural', type: 'tshirt', price: 0 }), 0);
});

test('order message carries serial, type, colour, size and customer details', () => {
  const items = [
    { id: 'D002', name: '', type: 'tshirt', color: 'navy', size: 'L', price: 399, qty: 2 },
    { id: 'D014', name: 'Tripura Sundari', type: 'hoodie', color: 'maroon', size: 'XL', price: 1599, qty: 1 },
  ];
  const c = { name: 'Ria', phone: '9876543210', email: '', address: '12 Lake Rd', landmark: '', pin: '799001', city: 'Agartala', state: 'Tripura' };
  const msg = orderMessage(items, c, 'BS-261214-AB12');
  assert.strictEqual(cartTotal(items), 2397);
  assert.match(msg, /New order · BS-261214-AB12/);
  assert.match(msg, /ITEMS \(3 pcs\)/);
  assert.match(msg, /\*1\. D002\*\n👕 T-Shirt  │  🔵 Navy Blue  │  Size \*L\*\n2 × ₹399 = \*₹798\*/);
  assert.match(msg, /\*2\. D014 · Tripura Sundari\*\n🧥 Hoodie  │  🔴 Maroon  │  Size \*XL\*\n1 × ₹1,599 = \*₹1,599\*/);
  assert.match(msg, /TOTAL  ₹2,397/);
  assert.match(msg, /🏙️ Agartala, Tripura – 799001/);
  assert.doesNotMatch(msg, /✉️|Near/); // blank optionals are omitted
  assert.match(orderRef(new Date('2026-12-14')), /^BS-261214-[A-Z0-9]{4}$/);
  assert.ok(waLink(msg).startsWith('https://wa.me/918296582762?text='));
});

test('saleOf applies the 20% Christmas discount, rounded to whole rupees', () => {
  assert.strictEqual(saleOf({ price: 399 }), 319);
  assert.strictEqual(saleOf({ price: 1599 }), 1279);
});
