import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context=vm.createContext({});
for(const name of ['product-identity','automation','goods-review'])vm.runInContext(fs.readFileSync(new URL('../operations/customs/'+name+'.js',import.meta.url),'utf8'),context);
const auto=context.SepsAuto;
const source=text=>[{name:'synthetic-invoice.html',roleOverride:'invoice',pages:[{page:'HTML',text}]}];

test('priced invoice rows with financial-looking product words are actual goods, not fees',()=>{
 const text='Invoice\nInvoice Number: SYNTHETIC-001\nShipping Labels 2 6.00 12.00\nPayment Terminal 1 49.00 49.00\nInvoice Printer 1 32.00 32.00\nSubtotal $93.00\nShipping $5.00\nTax $4.00\nTotal $102.00';
 const result=auto.analyze(source(text));
 assert.equal(result.items.length,3);
 assert.deepEqual(Array.from(result.items,r=>r.description),['Shipping Labels','Payment Terminal','Invoice Printer']);
 assert.deepEqual(Array.from(result.items,r=>[r.qty,r.amount]),[['2','12.00'],['1','49.00'],['1','32.00']]);
 assert.equal(result.shipment.invoiceTotal,'93.00');
 const invoice=auto.invoice(text,'same invoice');assert.equal(invoice.shipping.value,'5.00');assert.equal(invoice.tax.value,'4.00');
 assert.equal(result.issues.length,0);
});

test('stacked screenshot prices and explicit unit quantities retain these product names',()=>{
 for(const title of ['Shipping Labels','Payment Terminal','Invoice Printer','Shipping Label Printer']){
  const result=auto.invoice(title+'\nQty: 2\nUnit Price: $10.00','cropped screenshot');
  assert.equal(result.items.length,1,title);
  assert.equal(result.items[0].description,title);
  assert.equal(result.items[0].qty,'2');
  assert.equal(result.items[0].amount,'20.00');
 }
});

test('quantity-anchor layouts do not stop at Invoice Printer as if it were a header',()=>{
 const result=auto.invoice('Invoice\n\nInvoice Printer\nQty: 2 $20.00\n\nSubtotal $20.00\nTotal $20.00','invoice layout');
 assert.equal(result.items.length,1);
 assert.equal(result.items[0].description,'Invoice Printer');
 assert.equal(result.items[0].qty,'2');
 assert.equal(result.items[0].amount,'20.00');
});

test('actual financial headings and transport/party fields remain excluded from merchandise',()=>{
 for(const label of ['Invoice','Invoice Total','Invoice Number','InvoiceNo','InvoiceDate','Payment','Payment Method','Payment Summary','Payment for invoice','Shipping','Shipping Fee','Shipping Charges','Shipping & Handling','Shipping Discount','Shipping Address','Shipping Method','Freight','Insurance','Subtotal','Grand Total','Sales Tax','Tax','Taxes','Discount','Amount Due','Carrier','Carrier Example Company','Consignee','Consignee Example Person','Shipper Example Company','Exporter Example Company','Balance Due','Total Before Tax','Freight Charges','Insurance Premium','Discount Total','Taxes Total','Delivery Cost','Delivery Date','Date of shipment']){
  assert.equal(auto.invoice(label+' $10.00','financial field').items.length,0,label);
 }
});


test('ordinary merchandise is not dropped because its title begins with an accounting or transport word',()=>{
 for(const title of ['Balance Bike','Carrier Bags','Shipper Boxes','Delivery Truck Toy','Date Palm Tree','Total Gym Bench','Freight Wagon','Insurance Document Holder','Discount Stickers','Tax Forms']){
  const text='Invoice\n'+title+' 2 10.00 20.00\nSubtotal $20.00\nTotal $20.00';
  const result=auto.invoice(text,'priced invoice');
  assert.equal(result.items.length,1,title);
  assert.equal(result.items[0].description,title);
  assert.equal(result.items[0].qty,'2');
  assert.equal(result.items[0].amount,'20.00');
  const stacked=auto.invoice(title+'\nQty: 2\nUnit Price: $10.00','stacked item');
  assert.equal(stacked.items.length,1,title+' stacked');
  assert.equal(stacked.items[0].description,title);
 }
});
