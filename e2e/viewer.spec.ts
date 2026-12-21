import { expect, test, type Page } from '@playwright/test';

/**
 * Tampilan ala PDF viewer (builder dan renderer): lembar kertas berukuran mm sebenarnya, zoom, dan
 * pemilihan kertas. happy-dom tidak punya tata letak, jadi ukuran, "pas lebar", dan hit-test drag-drop
 * pada zoom ≠ 100% hanya bisa dibuktikan di sini.
 */

const MM = 96 / 25.4;
const schema = {
  schemaVersion: 1,
  title: 'Formulir Uji',
  description: 'Deskripsi form yang cukup panjang agar membungkus ke baris berikutnya pada lebar kertas yang sempit.',
  fields: [
    { type: 'text', id: 'a', label: 'Isian A' },
    { type: 'text', id: 'b', label: 'Isian B' },
    { type: 'text', id: 'c', label: 'Isian C' },
  ],
};

/** Halaman demo hanya berisi builder; renderer pembanding dipasang oleh tes (kotak 500px, lebih sempit dari lembar A4). */
async function addRenderer(page: Page) {
  await page.evaluate(() => {
    const box = document.createElement('div');
    box.style.cssText = 'width:500px;height:50vh;margin-top:16px';
    const el = document.createElement('fb-renderer');
    el.setAttribute('no-submit', '');
    el.style.cssText = 'display:block;height:100%';
    box.append(el);
    document.body.append(box);
  });
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 1200 });
  await page.goto('/builder.html');
  await page.waitForFunction(() => document.querySelector('fb-builder')?.shadowRoot?.querySelector('.fb-form'));
  await addRenderer(page);
  await page.evaluate((s) => {
    document.querySelector<any>('fb-builder').schema = s;
    document.querySelector<any>('fb-renderer').schema = s;
  }, schema);
  await page.evaluate(() => document.fonts.ready);
});

/** Ukuran lembar (px) di host `fb-builder` atau `fb-renderer`. */
const sheet = (page: Page, host: string) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel)!.shadowRoot!.querySelector<HTMLElement>('.fb-sheet')!;
    const r = el.getBoundingClientRect();
    return { w: r.width, h: r.height, zoom: el.style.zoom };
  }, host);

const click = (page: Page, host: string, selector: string) =>
  page.evaluate(([h, s]) => document.querySelector(h!)!.shadowRoot!.querySelector<HTMLElement>(s!)!.click(), [host, selector]);

const zoomTo = (page: Page, host: string, scale: number) =>
  page.evaluate(([h, z]) => {
    const el = document.querySelector<any>(h as string);
    if (h === 'fb-renderer') el.zoom = z;
    else {
      // builder: gunakan toolbar-nya, seperti pengguna
      const root = el.shadowRoot;
      const bar = (label: string) => root.querySelector(`button[aria-label="${label}"]`);
      root.querySelector('.fb-zoom-value').click(); // 100%
      const steps = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3];
      const n = steps.indexOf(z as number) - 3;
      for (let i = 0; i < Math.abs(n); i++) bar(n > 0 ? 'Perbesar' : 'Perkecil').click();
    }
  }, [host, scale] as const);

test('lembar A4 pada 100% berukuran 210 × 297 mm sebenarnya', async ({ page }) => {
  await zoomTo(page, 'fb-renderer', 1);
  await zoomTo(page, 'fb-builder', 1);
  for (const host of ['fb-renderer', 'fb-builder']) {
    const s = await sheet(page, host);
    expect(s.w, host).toBeCloseTo(210 * MM, 0);
    expect(s.h, host).toBeGreaterThanOrEqual(297 * MM - 1);
  }
});

test('zoom menskalakan lembar secara proporsional dan area gulir ikut membesar', async ({ page }) => {
  await zoomTo(page, 'fb-renderer', 1);
  const base = await sheet(page, 'fb-renderer');
  await zoomTo(page, 'fb-renderer', 1.5);
  const big = await sheet(page, 'fb-renderer');
  expect(big.w / base.w).toBeCloseTo(1.5, 2);
  expect(big.h / base.h).toBeCloseTo(1.5, 2);
  // Tata letak tidak berubah (baris tidak dipenggal ulang): tinggi isi tepat 1,5×.
  const contentH = (host: string) =>
    page.evaluate((sel) => document.querySelector(sel)!.shadowRoot!.querySelector('.fb-form')!.getBoundingClientRect().height, host);
  await zoomTo(page, 'fb-renderer', 1);
  const h1 = await contentH('fb-renderer');
  await zoomTo(page, 'fb-renderer', 1.5);
  expect((await contentH('fb-renderer')) / h1).toBeCloseTo(1.5, 2);

  // Kotak renderer (500px) lebih sempit dari lembar: bisa digulir mendatar sampai tepi kiri dan kanan lembar.
  const scroll = await page.evaluate(() => {
    const el = document.querySelector('fb-renderer')!.shadowRoot!.querySelector<HTMLElement>('.fb-scroll')!;
    const sheet = el.querySelector<HTMLElement>('.fb-sheet')!;
    el.scrollLeft = 0;
    const left = sheet.getBoundingClientRect().left - el.getBoundingClientRect().left;
    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, left };
  });
  expect(scroll.scrollWidth).toBeGreaterThan(scroll.clientWidth);
  expect(scroll.left).toBeGreaterThanOrEqual(0); // tepi kiri lembar tidak terpotong di luar area gulir
});

test('"pas lebar" mengecil di area sempit dan tidak pernah membesar di area lebar', async ({ page }) => {
  // Renderer di kotak 500px: lembar mengecil hingga muat.
  const narrow = await page.evaluate(() => {
    const el = document.querySelector<any>('fb-renderer');
    el.zoom = 'fit';
    const scroll = el.shadowRoot.querySelector('.fb-scroll');
    return { sheet: el.shadowRoot.querySelector('.fb-sheet').getBoundingClientRect().width, area: scroll.clientWidth };
  });
  expect(narrow.sheet).toBeLessThanOrEqual(narrow.area);
  expect(narrow.sheet).toBeGreaterThan(narrow.area - 60); // ±24px ruang di tiap sisi, bukan menyusut berlebihan

  // Area diperlebar: tetap 100%.
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('fb-renderer')!.style.cssText = 'position:fixed;left:0;top:0;width:1600px;height:600px;z-index:99';
  });
  await expect.poll(() => sheet(page, 'fb-renderer').then((s) => Math.round(s.w))).toBe(Math.round(210 * MM));
  expect(await page.evaluate(() => document.querySelector<any>('fb-renderer').zoom)).toBe('fit');
});

test('Ctrl + roda mouse memperbesar/memperkecil; roda biasa tidak mengubah zoom', async ({ page }) => {
  await zoomTo(page, 'fb-renderer', 1);
  const area = page.locator('fb-renderer .fb-scroll');
  await area.hover();
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -100);
  await page.keyboard.up('Control');
  await expect.poll(() => page.evaluate(() => document.querySelector<any>('fb-renderer').zoom)).toBe(1.25);
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => document.querySelector<any>('fb-renderer').zoom)).toBe(1.25);
});

test('builder: memilih kertas dan orientasi mengubah ukuran lembar dan skema; renderer mengikuti', async ({ page }) => {
  await zoomTo(page, 'fb-builder', 1);
  await page.locator('fb-builder #fbp-paper').selectOption('A5');
  await page.locator('fb-builder #fbp-orientation').selectOption('landscape');
  const s = await sheet(page, 'fb-builder');
  expect(s.w).toBeCloseTo(210 * MM, 0); // A5 landscape: 210 × 148 mm
  expect(s.h).toBeGreaterThanOrEqual(148 * MM - 1);
  expect(s.h).toBeLessThan(210 * MM);
  const page_ = await page.evaluate(() => document.querySelector<any>('fb-builder').getSchema().page);
  expect(page_).toEqual({ paper: 'A5', orientation: 'landscape', marginMm: 15 });
  // Renderer yang diberi skema hasil builder menampilkan kertas yang sama.
  await page.evaluate(() => {
    document.querySelector<any>('fb-renderer').schema = document.querySelector<any>('fb-builder').getSchema();
  });
  await zoomTo(page, 'fb-renderer', 1);
  const r = await sheet(page, 'fb-renderer');
  expect(r.w).toBeCloseTo(210 * MM, 0);
  expect(r.h).toBeLessThan(210 * MM);
});

for (const scale of [0.5, 1.5]) {
  test(`builder: drag-drop dari palet jatuh di tempat yang benar pada zoom ${scale * 100}%`, async ({ page }) => {
    await zoomTo(page, 'fb-builder', scale);
    expect((await sheet(page, 'fb-builder')).zoom).toBe(String(scale)); // zoom benar-benar aktif saat menyeret
    const ids = () => page.evaluate(() => document.querySelector<any>('fb-builder').getSchema().fields.map((f: any) => f.id));
    expect(await ids()).toEqual(['a', 'b', 'c']);

    // Jatuhkan "Teks" di separuh bawah field A → disisipkan setelah A (bukan di akhir, bukan sebelum A).
    const hitA = page.locator('fb-builder .fbb-hit[aria-label="Pilih field Isian A"]');
    const box = (await hitA.boundingBox())!;
    await page.locator('fb-builder .fbb-palette-item[data-type="text"]').dragTo(hitA, {
      targetPosition: { x: box.width / 2, y: box.height * 0.85 },
    });
    const after = await ids();
    expect(after).toHaveLength(4);
    expect(after[0]).toBe('a');
    expect(after.slice(2)).toEqual(['b', 'c']);
  });

  test(`builder: memindahkan field lewat drag-drop pada zoom ${scale * 100}%`, async ({ page }) => {
    await zoomTo(page, 'fb-builder', scale);
    expect((await sheet(page, 'fb-builder')).zoom).toBe(String(scale)); // zoom benar-benar aktif saat menyeret
    const ids = () => page.evaluate(() => document.querySelector<any>('fb-builder').getSchema().fields.map((f: any) => f.id));
    const hitC = page.locator('fb-builder .fbb-hit[aria-label="Pilih field Isian C"]');
    const hitA = page.locator('fb-builder .fbb-hit[aria-label="Pilih field Isian A"]');
    const box = (await hitA.boundingBox())!;
    // C dijatuhkan di separuh atas A → C menjadi yang pertama.
    await hitC.dragTo(hitA, { targetPosition: { x: box.width / 2, y: box.height * 0.15 } });
    expect(await ids()).toEqual(['c', 'a', 'b']);
  });
}
