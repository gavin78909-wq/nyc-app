// Writes data/deals.json the way it's laid out by hand: 2-space JSON, with
// short lists of numbers (like days: [1, 2, 3, 4, 5]) kept on one line, and a
// newline at the end. Keeps diffs in pull requests small and readable.

export function formatFeed(feed) {
  const json = JSON.stringify(feed, null, 2);
  // An array holding only numbers, spread over several lines → one line.
  // Requiring the line breaks means text inside a string is never touched
  // (JSON strings can't contain a raw line break).
  const num = '-?\\d[\\d.eE+-]*';
  const list = new RegExp(`\\[\\n\\s*(${num}(?:,\\n\\s*${num})*)\\n\\s*\\]`, 'g');
  const collapsed = json.replace(list, (_, inner) => `[${inner.split(/,\s*/).join(', ')}]`);
  return collapsed + '\n';
}
