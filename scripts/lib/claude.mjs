// Claude reads a page and pulls out a happy hour, with a word-for-word quote
// as proof. Shared by the deal collector and the daily refresh job.
//
// The Claude SDK and zod are only loaded when this is used, so scripts that
// run without a Claude key don't need them.

export async function makeExtractor() {
  const [{ default: Anthropic }, { betaZodOutputFormat }, { z }] = await Promise.all([
    import('@anthropic-ai/sdk'),
    import('@anthropic-ai/sdk/helpers/beta/zod'),
    import('zod'),
  ]);

  const Deal = z.object({
    has_happy_hour: z.boolean(),
    windows: z.array(
      z.object({
        days: z.array(z.number().int().describe('0 = Sunday ... 6 = Saturday')),
        start: z.string().describe('24h HH:MM'),
        end: z.string().describe('24h HH:MM; earlier than start if it runs past midnight'),
      }),
    ),
    items: z.array(
      z.object({
        label: z.string(),
        kind: z.enum(['cocktail', 'well', 'beer', 'wine', 'combo', 'oysters', 'food']),
        price: z.number().nullable().describe('Dollars. null if the page gives no final price (e.g. "$2 off")'),
      }),
    ),
    evidence_quote: z
      .string()
      .describe('A short passage copied word for word from the page that shows the happy hour times and prices'),
    source_url: z.string().describe('Which of the given page URLs the deal is on'),
  });

  const anthropic = new Anthropic();

  // pages: [{ url, text }]. Returns the parsed deal, or undefined on refusal.
  return async function extract(placeName, pages) {
    const doc = pages
      .map((p) => `=== PAGE: ${p.url} ===\n${p.text.slice(0, 15000)}`)
      .join('\n\n');
    const msg = await anthropic.beta.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      output_config: { effort: 'low', format: betaZodOutputFormat(Deal) },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system:
        'You extract happy hour deals from restaurant and bar web pages. Use only what the pages say. ' +
        'Never guess a price, day or time. If the pages do not describe a happy hour, set has_happy_hour to false ' +
        'and leave the lists empty. Quote the evidence exactly as written on the page.',
      messages: [{ role: 'user', content: `Place: ${placeName}\n\n${doc}` }],
    });
    if (msg.stop_reason === 'refusal') return undefined;
    return msg.parsed_output ?? undefined;
  };
}

// Loose comparison for checking that a quote is really on the page.
export const normalizeQuote = (s) => s.toLowerCase().replace(/\s+/g, ' ').replace(/[’']/g, "'").trim();
