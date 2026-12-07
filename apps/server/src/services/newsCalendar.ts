import type { EconomicEvent, NewsItem } from '@view-trade/shared';

interface RawFfEvent {
  title?: string;
  country?: string;
  date?: string;
  impact?: string;
  forecast?: string;
  previous?: string;
  actual?: string;
}

const NEWS_FEEDS: Array<{ category: string; url: string }> = [
  {
    category: 'Markets',
    url: 'https://feeds.finance.yahoo.com/rss/2.0/headline?s=GC=F,%5ENDX,%5EGSPC,EURUSD=X,BTC-USD&region=US&lang=en-US',
  },
  {
    category: 'Gold',
    url: 'https://feeds.finance.yahoo.com/rss/2.0/headline?s=GC=F,SI=F,CL=F&region=US&lang=en-US',
  },
  {
    category: 'Nasdaq',
    url: 'https://feeds.finance.yahoo.com/rss/2.0/headline?s=%5ENDX,QQQ,NVDA,AAPL&region=US&lang=en-US',
  },
  {
    category: 'Crypto',
    url: 'https://feeds.finance.yahoo.com/rss/2.0/headline?s=BTC-USD,ETH-USD,SOL-USD&region=US&lang=en-US',
  },
];

function decodeXmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function parseRssItems(xml: string, category: string): NewsItem[] {
  const items: NewsItem[] = [];
  const itemMatches = xml.matchAll(/<item>([\s\S]*?)<\/item>/g);
  for (const m of itemMatches) {
    const block = m[1] ?? '';
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
    const pubDateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    const guidMatch = block.match(/<guid[^>]*>([\s\S]*?)<\/guid>/);

    const title = decodeXmlEntities(titleMatch?.[1] ?? '');
    const link = decodeXmlEntities(linkMatch?.[1] ?? '');
    const pubDate = decodeXmlEntities(pubDateMatch?.[1] ?? '');
    if (!title || !link) continue;

    const ts = pubDate ? Math.floor(Date.parse(pubDate) / 1000) : Math.floor(Date.now() / 1000);
    items.push({
      id: decodeXmlEntities(guidMatch?.[1] ?? link),
      title,
      link,
      pubDate,
      timestamp: Number.isFinite(ts) ? ts : Math.floor(Date.now() / 1000),
      source: 'Yahoo Finance',
      category,
    });
  }
  return items;
}

export class NewsCalendarService {
  private calendarCache: { data: EconomicEvent[]; fetchedAt: number } | null = null;
  private newsCache = new Map<string, { data: NewsItem[]; fetchedAt: number }>();
  private readonly ttlMs = 5 * 60 * 1000;

  async getEconomicCalendar(): Promise<EconomicEvent[]> {
    const now = Date.now();
    if (this.calendarCache && now - this.calendarCache.fetchedAt < this.ttlMs) {
      return this.calendarCache.data;
    }

    const res = await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json', {
      headers: { Accept: 'application/json', 'User-Agent': 'ViewTrade/1.0' },
    });
    if (!res.ok) {
      if (this.calendarCache) return this.calendarCache.data;
      throw new Error(`Forex Factory feed failed (${res.status})`);
    }
    const raw = (await res.json()) as RawFfEvent[];
    const events: EconomicEvent[] = raw
      .filter((e) => e.title && e.date)
      .map((e, idx) => {
        const ms = Date.parse(e.date!);
        const impactNorm: EconomicEvent['impact'] =
          e.impact === 'High' || e.impact === 'Medium' || e.impact === 'Low' || e.impact === 'Holiday'
            ? e.impact
            : 'Low';
        return {
          id: `ff-${idx}-${e.country ?? 'GLB'}-${ms}`,
          title: e.title!,
          country: e.country ?? 'USD',
          date: e.date!,
          timestamp: Number.isFinite(ms) ? Math.floor(ms / 1000) : 0,
          impact: impactNorm,
          forecast: e.forecast ?? '',
          previous: e.previous ?? '',
          actual: e.actual,
        };
      })
      .sort((a, b) => a.timestamp - b.timestamp);

    this.calendarCache = { data: events, fetchedAt: now };
    return events;
  }

  async getNews(category = 'Markets'): Promise<NewsItem[]> {
    const now = Date.now();
    const feed = NEWS_FEEDS.find((f) => f.category.toLowerCase() === category.toLowerCase()) ?? NEWS_FEEDS[0]!;
    const cached = this.newsCache.get(feed.category);
    if (cached && now - cached.fetchedAt < this.ttlMs) {
      return cached.data;
    }

    const res = await fetch(feed.url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
    });
    if (!res.ok) {
      if (cached) return cached.data;
      throw new Error(`News feed failed (${res.status})`);
    }
    const xml = await res.text();
    const parsed = parseRssItems(xml, feed.category)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 40);

    this.newsCache.set(feed.category, { data: parsed, fetchedAt: now });
    return parsed;
  }
}
