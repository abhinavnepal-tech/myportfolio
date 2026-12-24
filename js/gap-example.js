// A real result, saved so the tool never opens empty.
const topic = (name, count, ...titles) => ({ topic: name, count, pages: titles.map((title) => ({ title })) });

export const EXAMPLE = {
  note: "Example: Sally's Baking Addiction compared with King Arthur Baking, a flour company. Run on 25 December 2026.",
  result: {
    mine: { host: 'sallysbakingaddiction.com', pages: 1315, source: 'sitemap' },
    theirs: { host: 'kingarthurbaking.com', pages: 4989, source: 'sitemap', capped: true },
    shared: 3323,
    gaps: 1666,
    topics: [
      topic('Bread', 184, 'For the love of scali bread', 'Cinnamon bread in a hurry'),
      topic('Sourdough', 99, 'How to make sourdough starter', 'Ultimate sourdough baguettes'),
      topic('Pizza', 72, 'Just in time pizza', 'Pizza chic, pizza cheap'),
      topic('Flour', 48, 'Baking with flour'),
      topic('Buns', 38, 'Onion buns', 'Cheese buns extraordinaire'),
      topic('Gluten free', 14, 'Gluten free cornbread', 'Gluten free fruit muffins'),
    ],
  },
};
