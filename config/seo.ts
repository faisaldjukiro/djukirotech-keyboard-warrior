import type { HtmlTagDescriptor, Plugin } from 'vite';

type SeoEnv = Record<string, string | undefined>;

export function resolveSiteUrl(env: SeoEnv): string | undefined {
  const custom = env.SITE_URL?.trim();
  const domain = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (!custom && !domain) return undefined;
  const url = new URL(custom || `https://${domain}`);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'SITE_URL harus berupa alamat utama website, misalnya https://game.djukirotech.com'
    );
  }
  return url.href;
}

export function seoPlugin(env: SeoEnv): Plugin {
  const siteUrl = resolveSiteUrl(env);
  return {
    name: 'keyboard-warrior-seo',
    apply: 'build',
    transformIndexHtml() {
      const tags: HtmlTagDescriptor[] = [
        {
          tag: 'script',
          attrs: { type: 'application/ld+json' },
          children: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'VideoGame',
            name: 'Keyboard Warrior',
            inLanguage: 'id',
            description:
              'Game mengetik stickman gratis berbahasa Indonesia. Bertarung dengan tembakan atau tinju dalam mode By One dan Keroyokan, dengan tema Netizen ID atau IT.',
            genre: ['Typing', 'Action'],
            gamePlatform: 'Web browser',
            applicationCategory: 'GameApplication',
            operatingSystem: 'Any',
            isAccessibleForFree: true,
            author: { '@type': 'Organization', name: 'djukirotech' },
            ...(siteUrl ? { url: siteUrl } : {}),
          }).replace(/</g, '\\u003c'),
        },
      ];
      if (siteUrl)
        tags.push(
          { tag: 'link', attrs: { rel: 'canonical', href: siteUrl } },
          { tag: 'meta', attrs: { property: 'og:url', content: siteUrl } }
        );
      if (env.GOOGLE_SITE_VERIFICATION?.trim())
        tags.push({
          tag: 'meta',
          attrs: {
            name: 'google-site-verification',
            content: env.GOOGLE_SITE_VERIFICATION.trim(),
          },
        });
      return tags;
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n${siteUrl ? `\nSitemap: ${siteUrl}sitemap.xml\n` : ''}`,
      });
      if (!siteUrl) return;
      const escaped = siteUrl
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${escaped}</loc></url>\n</urlset>\n`,
      });
    },
  };
}
