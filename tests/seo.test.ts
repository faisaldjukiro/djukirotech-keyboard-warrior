import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { build } from 'vite';
import { resolveSiteUrl, seoPlugin } from '../config/seo';

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((path) => rm(path, { recursive: true, force: true }))
  );
});

async function buildSeo(env: Record<string, string>) {
  const root = await mkdtemp(join(tmpdir(), 'keyboard-warrior-seo-'));
  directories.push(root);
  await writeFile(
    join(root, 'index.html'),
    '<!doctype html><html lang="id"><head><title>Keyboard Warrior</title></head><body>Game mengetik stickman</body></html>'
  );
  await build({
    configFile: false,
    root,
    logLevel: 'silent',
    plugins: [seoPlugin(env)],
  });
  return {
    html: await readFile(join(root, 'dist/index.html'), 'utf8'),
    robots: await readFile(join(root, 'dist/robots.txt'), 'utf8'),
    sitemap: () => readFile(join(root, 'dist/sitemap.xml'), 'utf8'),
  };
}

describe('alamat utama SEO', () => {
  it('menggunakan domain produksi Vercel meskipun build berasal dari preview', () => {
    expect(
      resolveSiteUrl({
        VERCEL_PROJECT_PRODUCTION_URL: 'game.example',
        VERCEL_URL: 'game-preview.example',
      })
    ).toBe('https://game.example/');
  });

  it('mengutamakan pilihan domain sendiri dan merapikan spasi', () => {
    expect(
      resolveSiteUrl({
        SITE_URL: ' https://custom.example/ ',
        VERCEL_PROJECT_PRODUCTION_URL: 'game.example',
      })
    ).toBe('https://custom.example/');
  });

  it('tidak mengarang domain saat proyek belum dideploy', () => {
    expect(resolveSiteUrl({})).toBeUndefined();
    expect(resolveSiteUrl({ VERCEL_URL: 'preview.example' })).toBeUndefined();
  });

  it.each([
    'bukan-url',
    'javascript:alert(1)',
    'https://user:secret@game.example',
    'https://game.example/path',
    'https://game.example/?query=1',
    'https://game.example/#hash',
  ])('menolak alamat utama yang tidak valid: %s', (url) => {
    expect(() => resolveSiteUrl({ SITE_URL: url })).toThrow();
  });
});

describe('berkas SEO hasil build', () => {
  it('menghasilkan canonical, sitemap, robots, dan data game pada domain produksi yang sama', async () => {
    const output = await buildSeo({
      VERCEL_PROJECT_PRODUCTION_URL: 'game.example',
    });
    expect(output.html).toContain(
      'rel="canonical" href="https://game.example/"'
    );
    expect(output.html).toContain(
      'property="og:url" content="https://game.example/"'
    );
    expect(output.robots).toContain('Allow: /');
    expect(output.robots).toContain(
      'Sitemap: https://game.example/sitemap.xml'
    );
    expect(await output.sitemap()).toContain(
      '<loc>https://game.example/</loc>'
    );
    const data = JSON.parse(
      output.html.match(
        /<script type="application\/ld\+json">(.*?)<\/script>/s
      )![1]
    );
    expect(data).toMatchObject({
      '@type': 'VideoGame',
      name: 'Keyboard Warrior',
      url: 'https://game.example/',
      inLanguage: 'id',
      author: { name: 'djukirotech' },
    });
  });

  it('build tanpa domain tetap bisa dirayapi dan tidak berisi canonical atau sitemap palsu', async () => {
    const output = await buildSeo({});
    expect(output.robots).toBe('User-agent: *\nAllow: /\n');
    expect(output.html).not.toContain('rel="canonical"');
    expect(output.robots).not.toContain('Sitemap:');
    await expect(output.sitemap()).rejects.toThrow(/ENOENT/);
  });

  it('memasang kode Search Console hanya saat diisi dan melakukan escape pada atribut HTML', async () => {
    const token = 'verification"/><script>alert(1)</script>';
    const output = await buildSeo({
      SITE_URL: 'https://custom.example',
      GOOGLE_SITE_VERIFICATION: token,
    });
    expect(output.html).toContain('name="google-site-verification"');
    expect(output.html).not.toContain('content="verification"/>');
    expect(output.html).not.toContain('<script>alert(1)</script>');
    expect(await output.sitemap()).toContain('https://custom.example/');
  });
});
