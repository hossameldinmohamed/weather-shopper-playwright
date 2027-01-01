# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: regression/shop.spec.ts >> adding the same product twice puts it in the cart twice
- Location: tests/regression/shop.spec.ts:79:1

# Error details

```
Error: The cart should hold both units of the product

expect(received).toHaveLength(expected)

Expected length: 2
Received length: 1
Received array:  [{"name": "Gary Bio Sandalwood SPF-50", "price": 250}]
```

# Page snapshot

```yaml
- generic [active] [ref=f1e1]:
  - generic [ref=f1e2]:
    - generic [ref=f1e3]:
      - heading "Checkout" [level=2] [ref=f1e4]
      - generic [ref=f1e5]: 
    - generic [ref=f1e6]:
      - table [ref=f1e7]:
        - rowgroup [ref=f1e8]:
          - row [ref=f1e9]:
            - columnheader "Item" [ref=f1e10]
            - columnheader "Price" [ref=f1e11]
        - rowgroup [ref=f1e12]:
          - row [ref=f1e13]:
            - cell "Gary Bio Sandalwood SPF-50" [ref=f1e14]
            - cell "250" [ref=f1e15]
      - paragraph [ref=f1e16]: "Total: Rupees 250"
    - button "Pay with Card" [ref=f1e19] [cursor=pointer]
  - paragraph [ref=f1e22]:
    - link "About" [ref=f1e23] [cursor=pointer]:
      - /url: /about
    - text: ©
    - link "Qxf2 Services" [ref=f1e24] [cursor=pointer]:
      - /url: https://qxf2.com/?utm_source=footer&utm_medium=click&utm_campaign=Weather%20shopper
    - text: 2018 - 2026
```

# Test source

```ts
  2   | import { SHOPPING_RULES, shopForTemperature } from '../../src/data/shopping-rules';
  3   | import { HomePage } from '../../src/pages/home.page';
  4   | import { ProductListPage } from '../../src/pages/product-list.page';
  5   | 
  6   | // Checks around the main flow: each one protects a rule the e2e test relies on, so when the e2e
  7   | // test fails, these say which part of the shop broke.
  8   | 
  9   | test(
  10  |     'the home page shows a temperature that calls for one of the shops',
  11  |     { tag: '@regression' },
  12  |     async ({ page }) => {
  13  |         const home = new HomePage(page);
  14  |         await home.open();
  15  |         const celsius = await home.readTemperature();
  16  |         expect(
  17  |             shopForTemperature(celsius),
  18  |             `${celsius} °C calls for no shop: the shop should show 1-18 °C or 35-49 °C`,
  19  |         ).toBeDefined();
  20  |     },
  21  | );
  22  | 
  23  | for (const rule of SHOPPING_RULES) {
  24  |     test(
  25  |         `the ${rule.shop} page lists six products with a name and a price`,
  26  |         { tag: '@regression' },
  27  |         async ({ page }) => {
  28  |             await test.step(`Home · open the ${rule.shop}`, async () => {
  29  |                 const home = new HomePage(page);
  30  |                 await home.open();
  31  |                 await home.openShop(rule);
  32  |             });
  33  | 
  34  |             await test.step('Shop · read the products', async () => {
  35  |                 const products = await new ProductListPage(page).readProducts();
  36  |                 expect(products, 'The shop shows 6 of its 9 products').toHaveLength(6);
  37  |                 for (const product of products) {
  38  |                     expect(product.name, 'Every product should have a name').not.toBe('');
  39  |                     expect(
  40  |                         product.price,
  41  |                         `${product.name} should have a positive price`,
  42  |                     ).toBeGreaterThan(0);
  43  |                 }
  44  |                 expect(
  45  |                     new Set(products.map((product) => product.name)).size,
  46  |                     'No product should be listed twice',
  47  |                 ).toBe(products.length);
  48  |             });
  49  |         },
  50  |     );
  51  | }
  52  | 
  53  | test('the cart counter counts the products added', { tag: '@regression' }, async ({ page }) => {
  54  |     const shop = new ProductListPage(page);
  55  |     await page.goto('/moisturizer');
  56  |     const [first, second] = await shop.readProducts();
  57  | 
  58  |     await test.step('Shop · start with an empty cart', async () => {
  59  |         expect(await shop.readCartCounter()).toBe('Empty');
  60  |     });
  61  | 
  62  |     await test.step('Shop · add two different products', async () => {
  63  |         await shop.addToCart(first);
  64  |         expect(await shop.readCartCounter()).toBe('1 item(s)');
  65  |         await shop.addToCart(second);
  66  |         expect(await shop.readCartCounter()).toBe('2 item(s)');
  67  |     });
  68  | 
  69  |     await test.step('Cart · check that both products arrived', async () => {
  70  |         const cart = await shop.openCart();
  71  |         expect(await cart.readItems()).toEqual([first, second]);
  72  |     });
  73  | });
  74  | 
  75  | // A known bug of the shop: the cart is a map from name to price, so a second click on the same
  76  | // product counts it twice in the navigation bar but keeps it once in the cart.
  77  | // test.fail() keeps the bug visible: the test passes while the bug is there, and turns red the
  78  | // day it is fixed, so nobody forgets to update it.
  79  | test(
  80  |     'adding the same product twice puts it in the cart twice',
  81  |     {
  82  |         tag: ['@regression', '@known-bug'],
  83  |         annotation: {
  84  |             type: 'known bug',
  85  |             description: 'The counter says 2 items, the cart holds 1',
  86  |         },
  87  |     },
  88  |     async ({ page }) => {
  89  |         test.fail();
  90  |         const shop = new ProductListPage(page);
  91  |         await page.goto('/sunscreen');
  92  |         const [product] = await shop.readProducts();
  93  | 
  94  |         await shop.addToCart(product);
  95  |         await shop.addToCart(product);
  96  |         expect(await shop.readCartCounter()).toBe('2 item(s)');
  97  | 
  98  |         const cart = await shop.openCart();
  99  |         expect(
  100 |             await cart.readItems(),
  101 |             'The cart should hold both units of the product',
> 102 |         ).toHaveLength(2);
      |           ^ Error: The cart should hold both units of the product
  103 |     },
  104 | );
  105 | 
```