/* ============================================================
   Food library.
   Macros are per the serving named in `serving` — the numbers a
   kitchen scale or a package label gives you, not per 100g.
   Everything here is a reference estimate; brands vary.
   ============================================================ */

const FOODS = (function () {

  /* name, serving, cal, p(rotein), f(at), c(arb), step, tags */
  const F = (id, name, serving, cal, p, f, c, step, tags) =>
    ({ id, name, serving, cal, p, f, c, step: step || 1, tags: tags || '' });

  const LIST = [

    /* ---- the plan's own foods (Meal 1 / Meal 2 proteins) ---- */
    F('chicken',      'Chicken breast, cooked',        'oz',      47,  8.7, 1.0, 0,   1,   'plan protein'),
    F('beef93',       'Ground beef 93% lean, cooked',  'oz',      51,  7.4, 2.4, 0,   1,   'plan protein'),
    F('beef85',       'Ground beef 85% lean, cooked',  'oz',      61,  7.0, 4.1, 0,   1,   'protein'),
    F('chickthigh',   'Chicken thigh, cooked',         'oz',      60,  7.4, 3.2, 0,   1,   'protein'),
    F('steak',        'Steak, sirloin, cooked',        'oz',      56,  8.6, 2.1, 0,   1,   'protein'),
    F('pork',         'Pork chop, cooked',             'oz',      55,  8.0, 2.4, 0,   1,   'protein'),
    F('turkeyground', 'Ground turkey 93%, cooked',     'oz',      50,  7.3, 2.2, 0,   1,   'protein'),
    F('salmon',       'Salmon, cooked',                'oz',      58,  7.9, 2.7, 0,   1,   'protein'),
    F('whitefish',    'Tilapia / white fish, cooked',  'oz',      36,  7.5, 0.8, 0,   1,   'protein'),
    F('shrimp',       'Shrimp, cooked',                'oz',      28,  7.0, 0.3, 0,   1,   'protein'),
    F('tuna',         'Tuna, canned in water',         'oz',      33,  7.0, 0.4, 0,   1,   'protein'),
    F('deliturkey',   'Deli turkey breast',            'oz',      30,  5.5, 0.5, 1,   1,   'protein'),
    F('jerky',        'Beef jerky',                    'oz',      80,  9.0, 1.5, 6,   1,   'protein snack'),
    F('bacon',        'Bacon',                         'slice',   43,  3.0, 3.3, 0.1, 1,   'protein'),
    F('rotisserie',   'Rotisserie chicken, meat only', 'oz',      50,  7.8, 2.0, 0,   1,   'protein'),

    /* ---- eggs & dairy ---- */
    F('egg',          'Egg, large, whole',             'egg',     72,  6.3, 5.0, 0.4, 1,   'plan protein'),
    F('eggwhite',     'Egg white, large',              'white',   17,  3.6, 0.1, 0.2, 1,   'protein'),
    F('greekyog',     'Greek yogurt, plain nonfat',    'cup',     140, 24,  0,   9,   0.5, 'plan protein snack'),
    F('greekyog2',    'Greek yogurt, plain 2%',        'cup',     190, 20,  5,   8,   0.5, 'protein snack'),
    F('cottage',      'Cottage cheese, 1% lowfat',     'cup',     163, 28,  2.3, 6.2, 0.5, 'protein snack'),
    F('cheddar',      'Cheddar cheese',                'oz',      114, 7.0, 9.4, 0.4, 1,   'dairy'),
    F('mozz',         'Mozzarella, part-skim',         'oz',      85,  7.0, 5.5, 0.8, 1,   'dairy'),
    F('stringcheese', 'String cheese stick',           'stick',   80,  7.0, 5.5, 1,   1,   'dairy snack'),
    F('parm',         'Parmesan, grated',              'tbsp',    22,  2.0, 1.4, 0.2, 1,   'dairy'),
    F('milk2',        'Milk, 2%',                      'cup',     122, 8.0, 4.8, 12,  0.5, 'dairy'),
    F('milkwhole',    'Milk, whole',                   'cup',     149, 8.0, 8.0, 12,  0.5, 'dairy'),

    /* ---- nuts & spreads ---- */
    F('pb',           'Peanut butter',                 'tbsp',    95,  3.9, 8.0, 3.5, 1,   'plan snack'),
    F('peanuts',      'Peanuts',                       'oz',      161, 7.0, 14,  4.6, 1,   'plan snack'),
    F('almonds',      'Almonds',                       'oz',      164, 6.0, 14,  6.1, 1,   'snack'),
    F('almondbutter', 'Almond butter',                 'tbsp',    98,  3.4, 8.9, 3.0, 1,   'snack'),
    F('cashews',      'Cashews',                       'oz',      157, 5.2, 12,  9.0, 1,   'snack'),

    /* ---- the plan's vegetables ---- */
    F('broccoli',     'Broccoli, cooked',              'cup',     55,  3.7, 0.6, 11,  0.5, 'plan veg'),
    F('cauliflower',  'Cauliflower, cooked',           'cup',     29,  2.3, 0.6, 5.1, 0.5, 'plan veg'),
    F('caulirice',    'Cauliflower rice',              'cup',     25,  2.0, 0.3, 5.0, 0.5, 'veg'),
    F('greenbeans',   'Green beans, cooked',           'cup',     44,  2.4, 0.4, 10,  0.5, 'veg'),
    F('spinach',      'Spinach, raw',                  'cup',     7,   0.9, 0.1, 1.1, 1,   'veg'),
    F('salad',        'Mixed salad greens',            'cup',     8,   0.6, 0.1, 1.5, 1,   'veg'),
    F('bellpepper',   'Bell pepper, medium',           'pepper',  31,  1.2, 0.3, 7.2, 1,   'veg'),
    F('onion',        'Onion, chopped',                'cup',     64,  1.8, 0.2, 15,  0.5, 'veg'),
    F('avocado',      'Avocado, half',                 'half',    160, 2.0, 15,  8.5, 1,   'veg fat'),
    F('tomato',       'Tomato, medium',                'tomato',  22,  1.1, 0.2, 4.8, 1,   'veg'),

    /* ---- the plan's starches ---- */
    F('lctortilla',   'Low-carb tortilla',             'tortilla', 70, 5.0, 3.0, 16,  1,   'plan carb'),
    F('wheattoast',   'Whole wheat bread',             'slice',   80,  4.0, 1.1, 14,  1,   'plan carb'),
    F('tortillaflour','Flour tortilla, medium',        'tortilla', 140, 4.0, 3.5, 24, 1,   'carb'),
    F('rice',         'White rice, cooked',            'cup',     205, 4.3, 0.4, 45,  0.5, 'carb'),
    F('brownrice',    'Brown rice, cooked',            'cup',     216, 5.0, 1.8, 45,  0.5, 'carb'),
    F('potato',       'Potato, baked, medium',         'potato',  161, 4.3, 0.2, 37,  1,   'carb'),
    F('sweetpotato',  'Sweet potato, medium',          'potato',  103, 2.3, 0.2, 24,  1,   'carb'),
    F('oatmeal',      'Oatmeal, cooked',               'cup',     166, 5.9, 3.6, 28,  0.5, 'carb'),
    F('pasta',        'Pasta, cooked',                 'cup',     220, 8.1, 1.3, 43,  0.5, 'carb'),
    F('bagel',        'Bagel, plain',                  'bagel',   289, 11,  1.8, 56,  1,   'carb'),

    /* ---- Friday and eating out ---- */
    F('pizzacheese',  'Pizza, cheese, regular crust',  'slice',   285, 12,  10,  36,  1,   'friday'),
    F('pizzapep',     'Pizza, pepperoni',              'slice',   313, 13,  13,  36,  1,   'friday'),
    F('pizzathin',    'Pizza, thin crust',             'slice',   200, 9.0, 9.0, 21,  1,   'friday'),
    F('burger',       'Burger, quarter pound w/ bun',  'burger',  520, 30,  26,  40,  1,   'out'),
    F('fries',        'French fries, medium',          'order',   365, 4.0, 17,  48,  1,   'out'),
    F('chickensand',  'Grilled chicken sandwich',      'sandwich', 390, 32, 12,  38,  1,   'out'),
    F('burrito',      'Burrito bowl, chicken',         'bowl',    600, 45,  20,  55,  1,   'out'),
    F('wings',        'Chicken wings',                 'wing',    99,  9.0, 6.7, 0,   1,   'out'),

    /* ---- supplements & convenience ---- */
    F('whey',         'Whey protein powder',           'scoop',   120, 24,  1.5, 3.0, 1,   'protein'),
    F('proteinbar',   'Protein bar, typical',          'bar',     210, 20,  7.0, 22,  1,   'protein snack'),
    F('proteinshake', 'Ready-to-drink protein shake',  'bottle',  160, 30,  3.0, 5.0, 1,   'protein'),

    /* ---- fats, drinks, extras ---- */
    F('oliveoil',     'Olive oil',                     'tbsp',    119, 0,   13.5, 0,  1,   'plan fat'),
    F('butter',       'Butter',                        'tbsp',    102, 0.1, 11.5, 0,  1,   'fat'),
    F('mayo',         'Mayonnaise',                    'tbsp',    94,  0.1, 10,  0.1, 1,   'fat'),
    F('ranch',        'Ranch dressing',                'tbsp',    73,  0.1, 7.7, 1.0, 1,   'fat'),
    F('beer',         'Beer, regular',                 '12 oz',   153, 1.6, 0,   13,  1,   'drink'),
    F('lightbeer',    'Beer, light',                   '12 oz',   103, 0.9, 0,   5.8, 1,   'drink'),
    F('wine',         'Wine',                          '5 oz',    125, 0.1, 0,   4.0, 1,   'drink'),
    F('soda',         'Soda, regular',                 '12 oz',   140, 0,   0,   39,  1,   'drink'),
    F('coffee',       'Coffee, black',                 'cup',     2,   0.3, 0,   0,   1,   'drink'),
    F('icecream',     'Ice cream, vanilla',            'cup',     273, 4.6, 14,  31,  0.5, 'treat'),
    F('chips',        'Potato chips',                  'oz',      152, 2.0, 10,  15,  1,   'treat'),
    F('cookie',       'Cookie, medium',                'cookie',  148, 1.7, 7.0, 20,  1,   'treat')
  ];

  const BY_ID = LIST.reduce((a, f) => (a[f.id] = f, a), {});

  function search(q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return [];
    /* Rank a name that starts with the query above one that merely
       contains it, and float the plan's own foods to the top — those
       are what gets eaten most days. */
    const score = f => {
      const n = f.name.toLowerCase();
      const i = n.indexOf(q);
      let s = i === 0 ? 0 : (i > 0 ? 100 : 200);
      if (/\bplan\b/.test(f.tags)) s -= 50;
      return s + Math.min(n.length, 60) / 100;
    };
    return LIST
      .filter(f => f.name.toLowerCase().includes(q) || f.tags.includes(q))
      .sort((a, b) => score(a) - score(b))
      .slice(0, 25);
  }

  function byId(id) { return BY_ID[id] || null; }

  /* Scale a food to a quantity, rounded the way a label would show it. */
  function scale(food, qty) {
    const r1 = n => Math.round(n * 10) / 10;
    return {
      cal: Math.round(food.cal * qty),
      p:   r1(food.p * qty),
      f:   r1(food.f * qty),
      c:   r1(food.c * qty)
    };
  }

  return { LIST, search, byId, scale };
})();
