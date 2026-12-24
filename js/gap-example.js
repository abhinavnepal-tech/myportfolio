// A real result, saved so the tool never opens empty. Placeholder until the first real run.
export const EXAMPLE = {
  note: 'Example: a trekking company compared with a rival.',
  result: { mine: { host: 'kingarthurbaking.com', pages: 1499, source: 'sitemap' }, theirs: { host: 'sallysbakingaddiction.com', pages: 1316, source: 'sitemap' }, shared: 1057, gaps: 259,
    topics: [['Cookies', 33], ['Cupcakes', 18], ['Chicken', 12], ['White chocolate', 11], ['Peanut butter', 10], ['Poppy seed', 6], ['Red velvet', 3]].map(([topic, count]) => ({ topic, count, pages: [{ title: 'Example page', url: '#' }] })) },
};
