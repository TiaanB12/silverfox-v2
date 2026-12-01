/* ===== Silver Fox menu =====
   Edit dishes and prices here. The page draws the menu from these lists. */
// p: price, or v: [[option, price],...] when the option changes the price; c: choices that don't change the price
const FOOD = [
 {id:'breakfast',name:'The Late Breakfast Club',note:'Served 10:00–13:00. Every breakfast comes with a regular cappuccino or a glass of orange juice.',items:[
  {n:'Egg on Ciabatta',d:'Scrambled or fried eggs on toasted ciabatta.',p:50,c:['Scrambled','Fried']},
  {n:'Breakfast Bun',d:'Egg, bacon & mozzarella.',p:55},
  {n:'The Simple Fox',d:'1 egg, 2 slices of bacon, fried tomato & 1 slice of ciabatta.',p:55},
  {n:'The Big Fox',d:'2 eggs, 4 slices of bacon, mushrooms, fried tomato & 2 slices of ciabatta.',p:85}]},
 {id:'starters',name:'Starters',note:'Perfect to start, or to share.',items:[
  {n:'Peri-Peri Chicken Livers',d:'Tender chicken livers in a creamy peri-peri sauce, served with ciabatta.',p:69},
  {n:'Creamy Mussels (starter)',d:'Mussels in a garlic cream sauce, served with ciabatta.',p:70},
  {n:'Calamari (starter)',d:'Tender strips, grilled or fried.',p:75,c:['Grilled','Fried']},
  {n:'Jalapeño Poppers',d:'Jalapeños stuffed with cheese.',p:75}]},
 {id:'platter',name:'Build a Platter',note:'Great to share. Served with chips. Minimum of 2 items per platter.',items:[
  {n:'Cheese Grillers',p:45},{n:'Onion Rings',p:45},{n:'Mince Samoosa',p:49},
  {n:'Crumbed Chicken Strips',p:65},{n:'Crumbed Chicken Wings',p:65},{n:'Crumbed Mushrooms',p:69},
  {n:'3 Queen Prawns',p:70},{n:'Calamari Strips',p:75},{n:'Steak Strips',p:75},{n:'Pork Ribs',p:90}]},
 {id:'mains',name:'The Main Event',items:[
  {n:'Chicken Strips',d:'Tender chicken fillet in golden crumbs, served with chips or veg.',p:75,c:['Chips','Veg']},
  {n:'Peri-Peri Livers',d:'Tender chicken livers in a rich creamy sauce, served with creamy mash.',p:109},
  {n:'Prego Roll',d:'Sirloin or chicken in our signature marinade, on a fresh roll with chips.',v:[['Sirloin',115],['Chicken',99]]},
  {n:'Chicken Schnitzel',d:'Crumbed fried chicken fillets topped with a sauce of your choice, with chips & veg.',p:120,c:['Cheese sauce','Mushroom sauce','Pepper sauce','Garlic sauce']},
  {n:'Steak, Egg & Chips',d:'A proper steak with a fried egg and chips.',v:[['200g Sirloin',109],['300g Rump',139]]},
  {n:'Saucy Pork Ribs',d:'Basted in our house sauce, with chips or veg.',v:[['500g',170],['1kg',280]],c:['Chips','Veg']}]},
 {id:'sea',name:'From the Sea',items:[
  {n:'Creamy Mussels',d:'Mussels in a garlic cream sauce, served with ciabatta.',p:120},
  {n:'Calamari Strips (main)',d:'Tender calamari strips, grilled or fried, with chips or veg.',p:130,c:['Grilled, chips','Grilled, veg','Fried, chips','Fried, veg']},
  {n:'Surf & Turf',d:'200g sirloin with 3 queen prawns, served with chips or rice & veg.',p:175,c:['Chips','Rice & veg']}]},
 {id:'burgers',name:'The Burger Den',note:'All burgers served with chips. Add a slice of cheese R10 or a sauce R15 under Extras.',items:[
  {n:'Pure Beef Burger',d:'Fresh bun with caramelised onions & pickles.',v:[['125g',79],['200g',130]]},
  {n:'Chicken Burger',d:'Fresh bun with caramelised onions & pickles.',p:99},
  {n:'Asian Slaw Burger',d:'Crumbed chicken fillet with tangy coleslaw & pickles.',p:99},
  {n:'Blue Cheese & Bacon Burger',d:'200g pure beef patty with blue cheese, bacon, caramelised onions & pickles.',p:145}]},
 {id:'nachos',name:'Nacho Business',note:'Fully loaded nachos, because sharing is optional.',items:[
  {n:'Mixed Cheese Crunch',p:99},{n:'Spicy Chicken Crunch',p:119},{n:'Mexican Beef Crunch',p:119}]},
 {id:'pizza',name:'Pizzas & Flatbreads',items:[
  {n:'The Big Mozza',d:'Classic Margherita.',p:60},{n:'Coastal Classic',d:'Hawaiian.',p:75},{n:'Regina Royale',d:'Regina.',p:75},
  {n:'Garlic Groove',d:'Flatbread.',p:80},{n:'Chilli Kick',d:'Flatbread.',p:85},{n:'Sweet Heat Salami',p:100},
  {n:'Build Your Own Pizza',d:'A large pizza with 16 free toppings to choose from (extras available). Tell us your toppings in the order notes.',p:130}]},
 {id:'kids',name:'Little Foxes',note:'Kiddies pizzas & plates.',items:[
  {n:'Kiddies Pizza',p:55,c:['Margherita','Hawaiian','Regina']},{n:'Kids Chicken Strips & Chips',p:55},
  {n:'Kids Beef Burger & Chips',p:55},{n:'Kids Cheese Griller & Chips',p:55}]},
 {id:'sweet',name:'The Sweet Spot',note:"Because life's sweeter together.",items:[
  {n:'Choco Swirl Scoop',d:'Vanilla ice cream, chocolate sauce & sprinkles.',p:60},
  {n:'Waffle Wonder',d:'Warm waffle, vanilla ice cream, chocolate sauce & sprinkles.',p:70}]},
 {id:'extras',name:'Extras & House Sauces',items:[
  {n:'House Sauce',p:30,c:['Cheese','Mushroom','Pepper','Garlic']},{n:'Blue Cheese Sauce',p:40},
  {n:'Burger: add a sauce',p:15,c:['Cheese','Mushroom','Pepper','Garlic']},{n:'Burger: add cheese slice',p:10},
  {n:'Large Chips',p:40},{n:'Onion Rings (side)',p:40},{n:'Creamy Spinach & Butternut',p:40},
  {n:'Coleslaw',p:25},{n:'Bacon Bits',p:25},{n:'Jalapeños',p:10},{n:'2 Ciabatta Slices',p:10},{n:'Cheese Slice',p:10}]}
];
const DRINKS = [
 {name:'On Tap',items:[['Black Label / Castle Lite 300ml',28],['Black Label / Castle Lite 500ml',42]]},
 {name:'Cold Ones',items:[['Castle / Hansa / Tafel Lager / Black Label / Castle Lite / Castle Malt / Flying Fish',32],['Lion Lager 500ml',32],['Amstel / Amstel Radler / Castle 0%',35],['Castle Lite 500ml',37],['Heineken / Heineken 0% / Corona Extra / Corona Zero / Stella Artois',39],['Windhoek Draught / Windhoek Lager',42],['Heineken Silver',44],['Guinness',45],['Car Park John',56]]},
 {name:'Cider House',items:[['Bernini Classic / Mimosa / Blush',32],['Brutal Fruit / Smirnoff Spin / Smirnoff Ice',34],['Black Crown Dry Lemon / Gin & Tonic / Hunters / Savanna',39],['Jane Doe Ginger / Lemonade',65]]},
 {name:'Fox Tails (cocktails)',items:[['Rock Shandy / Steelworx Non-Alc',45],['Steelworx',60],['Aperol Spritz / Cosmopolitan / Mango Daiquiri / Sex on the Beach / Strawberry Daiquiri',75],['Espresso Martini / Margarita',80],['Bamboozled / Bloody Mary / Long Island',85]]},
 {name:'Fox Tails Jugs',items:[['Tequila Sunrise',75],['Sparkling Cosmo',120],['Cranberry Margarita',140],['Taste The Rainbow',140],['Cape Sunset',150]]},
 {name:'The Brandy Cabinet',items:[['Klipdrift / KWV 3YO / Richelieu',19],['Klipdrift Premium',22]]},
 {name:'The Whisky Den',items:[['Black & White / Johnnie Walker Red / Southern Comfort',19],["Ballantine's / Bells / J&B",20],['Tullamore Dew',23],["Jack Daniel's / Apple / Honey",25],['Gentleman Jack',30],['Jameson',32],['Johnnie Walker Black',36],['Jameson Select Reserve / Monkey Shoulder',38],['Glenfiddich',48]]},
 {name:'The Gin Joint',items:[["Inagin Classic / Gordon's",20],['Cape to Rio',25],['Tanqueray',25],['Bulldog Gin',30]]},
 {name:'Vodka Vault',items:[['Smirnoff',20],['SKYY Strawberry / SKYY Original',25]]},
 {name:'Rum Runners',items:[['Bacardi / Captain Morgan / Malibu / Spiced Gold',19],['Stroh Rum',36]]},
 {name:'Shot Clock',items:[['Amarula',20],['Banana / Cactus Jack / Peach Schnapps / Peppermint / Springbokkie / Strawberry Lips & more',20],["Chappy / Frangelico / I.O.U / Jack Daniel's Fire / Black Sambuca / Oyster",25],['Jose Cuervo Silver / Gold / Ponchos',29],['Disaronno / Jägermeister / Kahlúa',30],["Shanky's Whip",32],['El Jimador Tequila',34],['Espolon Tequila',48],['Don Julio',75]]},
 {name:'Soft Stuff',items:[['Still / Sparkling Water',22],['Coke range / Cream Soda / Fanta / Sprite / Fitch & Leedes',25],['Cappy Breakfast Blend / Orange Juice',32],['Red Bull / Appletizer / Grapetiser',38],['Tomato Cocktail',40],['Coke / Coke Zero / Sprite (1L)',42]]},
 {name:'The Coffee Corner',items:[['Espresso Single',24],['Americano / Tea / Espresso Double',31],['Cappuccino / Red Cappuccino / Decaf',35],['Latte',38],['Hot Chocolate',39],['Jumbo Americano',40],['Jumbo Cappuccino',46]]},
 {name:'Sweet Finish',items:[['Milkshake, small (chocolate, vanilla, strawberry, salted caramel, bubblegum)',40],['Milkshake, large',55],['Don Pedro (J&B / Bells / Jameson)',70],['Irish Coffee (Kahlúa / Amarula / Frangelico)',70]]}
];