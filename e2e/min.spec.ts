import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/**
 * Berkas `.min.js` hasil build dipakai apa adanya oleh halaman "server-rendered" (tanpa bundler),
 * dengan skema dikirim lewat atribut HTML. Dilayani oleh e2e/static-server.mjs di port 4174.
 */

const BASE = 'http://127.0.0.1:4174';
const MIN = (pkg: string) => `packages/${pkg}/dist/min/form-builder-${pkg}.min.js`;

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`http ${r.status()}: ${r.url()}`));
  return errors;
}

for (const pkg of ['renderer', 'builder', 'print']) {
  test(`${pkg}: berkas .min.js mandiri dan benar-benar diminify`, () => {
    const code = readFileSync(MIN(pkg), 'utf8');
    // Mandiri: tidak mengimpor berkas lain (relatif maupun nama paket).
    expect(code).not.toMatch(/\bfrom\s*["'`]\.{0,2}\//);
    expect(code).not.toMatch(/\bfrom\s*["'`](preact|zod|@form-builder)/);
    // Diminify: sedikit baris, hampir tanpa indentasi.
    expect(code.split('\n').length).toBeLessThan(1000);
    expect(code).not.toMatch(/\n\t+\S/);
  });
}

test('renderer: skema dan nilai dari atribut tampil tanpa JavaScript tambahan', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`${BASE}/examples/server-rendered/index.html`);
  await page.waitForFunction(() => document.querySelector('fb-renderer')?.shadowRoot?.querySelector('.fb-field'));

  const root = page.locator('fb-renderer');
  await expect(root.locator('.fb-title')).toHaveText('Formulir Pendaftaran');
  await expect(root.locator('#fb-nama')).toHaveValue('Budi Santoso');
  // status = menikah (dari atribut values) → field bersyarat tampil
  await expect(root.locator('#fb-pasangan')).toHaveValue('Ani');
  // tabel dengan satu baris dari values
  await expect(root.locator('.fb-table tbody tr')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('renderer: kondisi, validasi, dan kirim ke server (JSON)', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`${BASE}/examples/server-rendered/index.html`);
  const form = page.locator('fb-renderer');
  await form.locator('#fb-nama').waitFor();

  // ubah status → field pasangan hilang dari tampilan dan dari hasil
  await form.locator('#fb-status').selectOption('lajang');
  await expect(form.locator('#fb-pasangan')).toHaveCount(0);

  await form.locator('button[type="submit"]').click();
  const hasil = page.locator('#hasil');
  await expect(hasil).toContainText('"ok": true');
  const sent = JSON.parse(await hasil.innerText()).received;
  expect(sent).toEqual({ nama: 'Budi Santoso', status: 'lajang', barang: [{ nama: 'Pensil', qty: 3 }] });

  // kosongkan field wajib → tidak terkirim, error tampil
  await form.locator('#fb-nama').fill('');
  await form.locator('button[type="submit"]').click();
  await expect(hasil).toContainText('TIDAK VALID');
  await expect(form.locator('#fb-nama-err')).toHaveText('Wajib diisi');
  expect(errors).toEqual([]);
});

test('renderer: CSS agresif halaman tidak masuk ke dalam form', async ({ page }) => {
  await page.goto(`${BASE}/examples/server-rendered/index.html`);
  const button = page.locator('fb-renderer button[type="submit"]');
  await button.waitFor();
  const style = await button.evaluate((el) => {
    const s = getComputedStyle(el);
    return { color: s.color, border: s.borderTopStyle, bg: s.backgroundColor };
  });
  expect(style.color).toBe('rgb(255, 255, 255)');
  expect(style.border).toBe('solid');
  expect(style.bg).toBe('rgb(37, 99, 235)');
});

test('renderer: mengganti atribut schema setelah dimuat merender ulang', async ({ page }) => {
  await page.goto(`${BASE}/examples/server-rendered/index.html`);
  const form = page.locator('fb-renderer');
  await form.locator('#fb-nama').waitFor();
  await page.evaluate(() => {
    document.getElementById('form')!.setAttribute(
      'schema',
      JSON.stringify({ schemaVersion: 1, title: 'Baru', fields: [{ type: 'checkbox', id: 'ok', label: 'Setuju' }] }),
    );
  });
  await expect(form.locator('.fb-title')).toHaveText('Baru');
  await expect(form.locator('#fb-nama')).toHaveCount(0);
});

test('renderer: atribut schema yang rusak dilaporkan, bukan membuat halaman error', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`${BASE}/examples/server-rendered/index.html`);
  await page.locator('fb-renderer #fb-nama').waitFor();
  const events = await page.evaluate(
    () =>
      new Promise<unknown>((resolve) => {
        const el = document.getElementById('form')!;
        el.addEventListener('fb-schema-error', (e) => resolve((e as CustomEvent).detail), { once: true });
        el.setAttribute('schema', '{rusak');
      }),
  );
  expect(JSON.stringify(events)).toContain('bukan JSON');
  await expect(page.locator('fb-renderer .fb-schema-error')).toBeVisible();
  expect(errors).toEqual([]);
});

test('builder: skema dari atribut dimuat, diedit, lalu disimpan ke server', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`${BASE}/examples/server-rendered/builder.html`);
  const builder = page.locator('fb-builder');
  await builder.locator('.fbb-palette-item[data-type="date"]').waitFor();
  await expect(builder.locator('.fb-title')).toHaveText('Formulir Pendaftaran');

  await builder.locator('.fbb-palette-item[data-type="date"]').click();
  await page.getByRole('button', { name: 'Simpan ke server' }).click();
  await expect(page.locator('#status')).toHaveText('Tersimpan');
  const saved = JSON.parse(await page.locator('#hasil').innerText());
  expect(saved.fields.map((f: { id: string }) => f.id)).toEqual(['nama', 'status', 'pasangan', 'barang', 'tanggal_1']);
  expect(errors).toEqual([]);
});

test('print: dimuat lewat import() dari skrip biasa dan merender dokumen cetak', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`${BASE}/examples/server-rendered/index.html`);
  const text = await page.evaluate(async (url) => {
    const m = await import(url); // lewat variabel: berkas hasil build, bukan modul yang dikenal TypeScript
    const host = document.createElement('div');
    document.body.append(host);
    m.createPrintPreview(host, {
      schema: { schemaVersion: 1, title: 'Cetak', fields: [{ type: 'text', id: 'a', label: 'Nama' }] },
      values: { a: 'Budi' },
    });
    return { fn: typeof m.printForm, text: host.shadowRoot!.textContent };
  }, `${BASE}/${MIN('print')}`);
  expect(text.fn).toBe('function');
  expect(text.text).toContain('Budi');
  expect(errors).toEqual([]);
});
