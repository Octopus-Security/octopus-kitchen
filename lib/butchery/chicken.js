'use strict';

module.exports = {
  slug: 'chicken',
  name: 'Chicken and poultry',
  order: 6,
  summary: 'From the kill cone to a chilled, rested bird: scald, pluck, eviscerate, chill in ice water, break down into 8 pieces, and use the fat, giblets, feet, and frame.',
  covers: 'Chickens. Ducks and turkeys follow the same steps; the differences are noted where they matter (ducks need wax or a longer scald; turkeys need a bigger scald pot and two people).',
  time: 'Kill and bleed 5 min; scald and pluck 10-15 min; eviscerate 10 min; chill 2-4 h; rest 24-48 h; breakdown 5 min per bird once you are practiced. Expect 30-45 min for your first bird.',
  yield: 'Approximate only. A 6 lb (2.7 kg) live broiler gives about a 4 lb (1.8 kg) dressed carcass (roughly 65-70% of live weight), with a few ounces of giblets. A dressed 4 lb bird yields about 1.5 lb (680 g) of boneless meat, with the rest as bone, skin, and fat.',
  tools: [
    'Kill cone (or a homemade one from a traffic cone or a sheet metal cone) fixed at chest height',
    'Very sharp, narrow knife (a 3-4 inch / 8-10 cm blade) for the cut, and a second one for dressing',
    'Scald pot or tub with a thermometer that reads 140-160°F (60-71°C), and a heat source (a turkey fryer burner works)',
    'Dish soap, a drop or two per gallon, for the scald water',
    'Plucking rig (optional): a drill-powered plucker or a rubber-fingered drum. Otherwise pluck by hand',
    'Kitchen shears or poultry shears, and a cutting board that is easy to sanitize',
    'Large cooler or tub for ice water (about 1 lb of ice per lb of bird), thermometer, and a second tub for giblets',
    'Nitrile gloves, apron, and boots, and a hose with clean water',
    'Freezer bags, a vacuum sealer, or freezer paper, plus a marker for dates',
  ],
  law: [
    'Rules vary by state and country: check yours before you start.',
    'Home slaughter of your own birds for your own household is generally allowed in the US. You may not sell uninspected poultry unless your state or federal law gives you an exemption for small producers; those exemptions limit the number of birds per year and the way you sell, so ask your state department of agriculture before you sell a single bird.',
    'Backyard flocks may be limited by local ordinance (number of birds, roosters, or distance to neighbors). Rendering and dumping rules for waste vary too.',
    'Hunted ducks, geese, and turkeys: carry the licence, tag, or stamp required for the species, respect the bag limit, and keep one feathered wing on a waterfowl carcass until it reaches your home so wildlife officers can identify the species.',
    'If birds died of illness, or you suspect avian influenza (sudden deaths, swollen heads, many birds sick), do not eat them. Call your state veterinarian or agriculture office; reporting may be required.',
  ],
  safety: [
    'Salmonella and Campylobacter live in the gut of healthy birds. Wash hands with soap after every step, keep raw poultry away from other foods, and sanitize boards and knives with a food-safe sanitizer. Cook all poultry to 165°F (74°C) in the thickest part.',
    'Get the dressed carcass below 40°F (4°C) within 4 hours of slaughter, using ice water. Keep cold chain until the bird is frozen or cooked.',
    'Do not break the gall bladder (the small green sac stuck to the liver). Bile makes meat bitter and green. If it breaks, rinse and trim that area at once, and discard the liver.',
    'Do not tear the intestines, the crop, or the vent area. If a bird is contaminated by droppings, rinse the cavity and skin well under cold running water, and trim the affected tissue.',
    'Discard any bird that was sick before slaughter or whose carcass shows sores, tumors, an enlarged or spotted liver, cloudy air sacs, pus, a sour smell, or blue-green skin. Sick wild birds should never be handled bare-handed.',
    'Wear gloves and a mask when handling wild waterfowl, in case of avian influenza, and wash up well afterward. Keep pet birds and poultry away from the offal.',
    'Never leave birds in a closed bag at room temperature or let a scalded bird sit warm; the 40-140°F (4-60°C) zone breeds bacteria fast.',
  ],
  stages: [
    {
      title: 'Cone and cut',
      diagram: 'dressing',
      steps: [
        'Keep the bird off feed for 8-12 hours (with water) before you start so the crop and gut are empty, which keeps the carcass cleaner.',
        'Place the bird head-down in the kill cone with its head poking out the narrow end (mark 1). Stay calm; birds go quiet when upside down in the cone.',
        'Hold the head gently with one hand and make one firm cut just behind the jaw on one side of the neck, cutting both the jugular vein and the carotid artery (mark 2). A good cut is fast and bleeds freely. Do not saw the neck.',
        'Let the bird bleed 1-2 minutes in the cone. Flapping is reflex. Done looks like no blink when you touch the eye, a relaxed neck, and blood slowing to a drip.',
        'Do not scald or process a bird that is still blinking or breathing. If in doubt, cut again at the same spot.',
      ],
    },
    {
      title: 'Scald and pluck (or skin)',
      steps: [
        'Heat the scald water to 145-150°F (63-66°C) for a chicken, and add a drop of dish soap so the water gets through the feathers. Hotter water tears the skin and makes it rubbery.',
        'Hold the bird by the feet and dunk it up and down for about 30-60 seconds, covering all of it. Test by pulling a primary wing feather and a tail feather: they should come out with almost no effort.',
        'Pluck at once, by hand or in the plucker, starting with the wings and tail, then the breast, back, and legs. Pull away from the direction of feather growth with the heel of your hand. Done looks like smooth skin with a few pin feathers.',
        'Remove stubborn pin feathers with a blunt knife, or pinch them out with a thumb against the knife. Singe the fine hairs over a flame if you like.',
        'To skin instead of plucking: skip the scald. Cut the skin down the middle of the back and breast, then peel it away like removing a jacket. It is faster, but you lose the skin and the fat under it.',
        'For ducks: scald at 150-155°F (66-68°C) for 1-3 minutes, or use wax: dip the picked bird in melted paraffin wax at about 130-140°F (54-60°C), let it cool, and peel off the wax with the pin feathers. For turkeys, use a bigger pot (a turkey fryer), a scald of 145-150°F (63-66°C), and two people for lifting.',
      ],
    },
    {
      title: 'Remove the head, feet, and neck parts',
      diagram: 'dressing',
      steps: [
        'Cut off the head just behind the jaw if it is still attached (it stays on in some cuts), using a knife or shears.',
        'Cut the feet off at the hock joint (the knuckle halfway down the leg), bending the joint and cutting through the gap (mark 3). Keep the feet for stock.',
        'Cut the oil gland off the top of the tail if you can find it: a small bump above the tail with a nipple. It can taste musty.',
        'Slit the neck skin from the cut end down to the shoulders (mark 4). Pull the crop (the thin sac at the base of the neck, full of grain) and the windpipe and gullet out and cut them at the shoulders. Remove the neck at the base, keeping it for stock.',
        'Turn the bird breast-up on the board. Work in a clean area; rinse the bird under cold water.',
      ],
    },
    {
      title: 'Eviscerate',
      diagram: 'dressing',
      steps: [
        'Cut around the vent (the opening under the tail) with a small knife, keeping the blade pointing away from the intestine (mark 5). Make the opening about 1 inch (2.5 cm) wide, and free the vent from the skin.',
        'Slit the belly skin from the vent up to the tip of the breastbone (mark 6), cutting only through the skin and the thin belly wall. Do not cut into the gut.',
        'Reach in with two fingers and the palm of one hand against the breastbone, and loosen the organs from the rib cage with a sweeping motion, working to the neck end.',
        'Pull the heart, liver, gizzard, intestines, and everything attached out in one piece (mark 7). Do not break the gall bladder on the liver. Set the heart, gizzard, and liver in a bowl of cold water.',
        'Reach back in and pull out the lungs, which are pink, spongy, and tucked against the backbone and ribs, using your fingers or a spoon (a lung scoop works well too).',
        'Rinse the cavity under cold running water and check that no feces, blood clots, or organ bits are left. Done looks like a clean, empty cavity.',
      ],
    },
    {
      title: 'Chill and rest',
      steps: [
        'Move the bird into a tub of ice water right away: about 1 lb (450 g) of ice per lb of bird, topped with cold water. The water must stay at 34-38°F (1-3°C).',
        'Chill until the deepest part of the thigh is below 40°F (4°C), which takes 1-2 hours for a chicken, and 3-4 hours for a large duck or turkey. Never go beyond 4 hours total from slaughter. Check with a thermometer.',
        'Drain well, pat dry, and put the carcass in a bag or covered pan in the refrigerator at 34-38°F (1-3°C).',
        'Rest the bird 24-48 hours in the fridge before cooking or freezing, because meat cooked at peak rigor is tough. After resting, the meat relaxes and is tender.',
        'If you cannot keep it cold, do not rest it: cook it fresh or freeze it, then thaw it slowly in the fridge before cooking.',
      ],
    },
    {
      title: 'Break down',
      diagram: 'cuts',
      steps: [
        'Set the bird on the board breast-up. Cut through the skin between the leg and the breast, bend the leg out until the hip joint pops, and cut it off, then repeat on the other side. Separate the thigh (region 5) from the drumstick (region 6) at the knee joint: find the fat line on the inside and cut straight through the gap.',
        'Remove each wing (region 3) by cutting through the shoulder joint. For wing parts, cut the drumette from the flat at the elbow joint, and trim the tip.',
        'Cut along both sides of the backbone (region 4) with shears, from the tail to the neck, and take out the back and tail. Keep these for stock.',
        'Cut through the breastbone to split the breast (region 2) in half, and cut each half in two, to make 8 pieces: 2 breasts, 2 wings, 2 thighs, and 2 drumsticks (plus the back and neck).',
        'For a spatchcock: cut out the backbone with shears from tail to neck, flip the bird, and press down on the breastbone with the heel of your hand until it cracks and lies flat. Roast at 425-450°F (218-232°C) for 40-50 minutes to 165°F (74°C).',
        'Save the feet (region 8), neck (region 1), and tail (region 7) for stock.',
      ],
    },
    {
      title: 'Package and freeze',
      steps: [
        'Pat each piece or whole bird dry with paper towels.',
        'Bag pieces by type and family size, or whole birds one per bag. Press out all the air, or use a vacuum sealer.',
        'Put the giblets in a separate small bag inside or beside the bird, so you do not lose them.',
        'Write the contents and date on each bag. Freeze at 0°F (-18°C) or below, one layer on a tray until hard.',
        'Use whole birds within 12 months and pieces within 9 months for best quality. Thaw in the fridge (24 hours per 4-5 lb) and cook to 165°F (74°C).',
      ],
    },
  ],
  dressingMarks: [
    { n: 1, text: 'Place the bird head-down in the kill cone with the head poking out of the narrow end.' },
    { n: 2, text: 'Cut the jugular and carotid just behind the jaw and let it bleed 1-2 minutes.' },
    { n: 3, text: 'Cut the feet off at the hock joint (the dashed line across each leg).' },
    { n: 4, text: 'Slit the neck skin, pull out the crop and windpipe, and cut at the shoulders.' },
    { n: 5, text: 'Cut around the vent, keeping the blade clear of the intestine.' },
    { n: 6, text: 'Slit from the vent to the breastbone through the skin and belly wall only.' },
    { n: 7, text: 'Reach in, loosen the organs, and pull them out together without breaking the gall bladder; then remove the lungs.' },
  ],
  regions: [
    {
      n: 1,
      name: 'Neck',
      cuts: [
        { name: 'Neck', cook: 'Simmer 3-4 h for stock, or braise until the meat falls from the bone', notes: 'Small amount of tasty meat; ideal for stock' },
      ],
    },
    {
      n: 2,
      name: 'Breast',
      cuts: [
        { name: 'Bone-in breast', cook: 'Roast at 375°F (190°C) 35-45 min to 165°F (74°C)', notes: 'Keep the skin on to stay juicy' },
        { name: 'Boneless breast', cook: 'Pan-sear 5-6 min per side to 165°F (74°C), or slice thin for stir-fry', notes: 'Pound to an even thickness' },
        { name: 'Tenders', cook: 'Bread and fry, or sear 2-3 min per side', notes: 'The loose strip under the breast; also called tenderloin' },
      ],
    },
    {
      n: 3,
      name: 'Wing',
      cuts: [
        { name: 'Drumette', cook: 'Roast at 425°F (218°C) 35-45 min until crisp, to 165°F (74°C)', notes: 'The meaty part nearest the body' },
        { name: 'Flat (wingette)', cook: 'Same as drumette; bake or fry', notes: 'The middle section' },
        { name: 'Wing tip', cook: 'Add to stock', notes: 'Little meat, lots of collagen' },
      ],
    },
    {
      n: 4,
      name: 'Back (frame)',
      cuts: [
        { name: 'Back and frame', cook: 'Roast at 425°F (218°C) 30 min, then simmer 4-6 h for stock', notes: 'The back and ribs after the pieces are cut away' },
      ],
    },
    {
      n: 5,
      name: 'Thigh',
      cuts: [
        { name: 'Bone-in thigh', cook: 'Roast at 400°F (205°C) 40-50 min, or braise 45 min; best at 175-185°F (80-85°C)', notes: 'Safe at 165°F (74°C), but dark meat is better when cooked further' },
        { name: 'Boneless thigh', cook: 'Pan-sear 6-8 min per side or grill', notes: 'Forgiving and flavorful' },
      ],
    },
    {
      n: 6,
      name: 'Drumstick',
      cuts: [
        { name: 'Drumstick', cook: 'Roast at 400°F (205°C) 40-45 min, or grill over indirect heat to 175°F (80°C)', notes: 'Good for crowds and kids' },
      ],
    },
    {
      n: 7,
      name: 'Tail (and rump)',
      cuts: [
        { name: 'Tail piece', cook: 'Roast with the back, or use in stock', notes: 'Also called the pope\'s nose; fatty and rich' },
      ],
    },
    {
      n: 8,
      name: 'Feet',
      cuts: [
        { name: 'Feet', cook: 'Simmer 3-4 h in stock for collagen; scald 30 s and peel the yellow outer skin first', notes: 'A good stock sets to jelly when chilled' },
      ],
    },
  ],
  uses: [
    {
      part: 'Bones (frame, back, neck, feet)',
      items: [
        'Roast the frame, back, and neck at 425°F (218°C) for 30-45 minutes, then cover with water (about 1 gallon per 3-4 lb, or 4 L per 1.5-1.8 kg), add an onion, a carrot, a celery stalk, and a splash of vinegar, and simmer 4-6 hours.',
        'Add the scalded and peeled feet and the wing tips for more gelatin. Skim the foam in the first hour and strain through a fine sieve when done.',
        'Cool the stock fast in a shallow pan in an ice bath, then refrigerate (3-4 days) or freeze (6 months). Skim off the fat when it sets.',
        'Raw bones, backs, and necks can go to dogs, but never cooked bones: they splinter.',
      ],
    },
    {
      part: 'Fat (schmaltz)',
      items: [
        'Collect the pale yellow fat from around the cavity and the skin. Chop it small and put it in a pot with 1/4 cup (60 ml) of water per 1 lb (450 g) of fat.',
        'Cook gently on low heat (about 250°F, 121°C) for 1-2 hours until the fat is liquid and the pieces are golden and floating. Do not let it smoke.',
        'Strain through cheesecloth into a clean jar. Keep in the fridge up to 6 months, or the freezer a year.',
        'Cracklings (gribenes) left behind taste good fried with onions. Use schmaltz for roasting potatoes, frying, and matzo ball soup.',
        'Duck and goose fat render the same way and are prized for roasting potatoes.',
      ],
    },
    {
      part: 'Organs (giblets: heart, gizzard, liver)',
      items: [
        'Heart: trim the top and fat, and rinse. Sear or grill it quickly, or simmer it in stock. It should be firm and dark red.',
        'Gizzard: slit it open, rinse out the grit, and peel off the yellow lining. Simmer 1.5-2 hours (or 45 minutes in a pressure cooker) until tender, then fry or slice into a stew.',
        'Liver: it should be a uniform, glossy brown. Cut away the green gall bladder with a bit of the liver around it if it was stuck. Discard any liver with white or yellow spots, cysts, green stains, or an off smell. Sauté 2-3 minutes per side until no pink remains and it reaches 165°F (74°C), or make pâté (cooked to the same 165°F).',
        'Keep giblets cold and cook within 2 days or freeze them.',
      ],
    },
    {
      part: 'Feathers and skin',
      items: [
        'Compost feathers: they are rich in nitrogen but break down slowly, so mix them with wet greens or bury them in a bed.',
        'Duck and goose down can be dried, washed, and used to stuff pillows or insulate a jacket if you have patience and clean birds.',
        'Wing and tail feathers can be dried for crafts or fishing flies. Do not keep feathers from sick birds.',
        'Skin from skinned birds can be fried crisp or rendered with the fat.',
      ],
    },
    {
      part: 'Everything else',
      items: [
        'Blood: let it drain into a bucket and add it to compost or bury it, or use it in the garden as a source of nitrogen. Do not leave it out where predators will find it.',
        'Head, intestines, lungs, and crop: not worth keeping. Bury at least 2 feet (60 cm) deep or compost in a hot pile.',
        'Keep offal from sick birds out of the compost and away from the flock; burn or bury it deeply.',
      ],
    },
  ],
  recipes: [],
};
