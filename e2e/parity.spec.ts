import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Janji utama proyek: renderer, print, dan builder terlihat sama. Di sini renderer dibandingkan dengan
 * pratinjau print pada skema contoh: posisi dan lebar tiap blok harus sama (toleransi 1,5px).
 * Tabel (repeater) dikecualikan dari perbandingan tinggi karena renderer punya kolom aksi dan tombol tambah.
 */

const TOLERANCE = 1.5;

interface Box { kind: string; text: string; x: number; y: number; w: number; h: number }

/** Kotak tiap blok (judul, bagian, field) relatif ke sudut konten, dalam urutan dokumen. */
async function collect(page: Page, host: string): Promise<{ boxes: Box[]; repeaterIndex: number }> {
  return page.evaluate((sel) => {
    const root = document.querySelector(sel)!.shadowRoot!;
    const container = root.querySelector<HTMLElement>('.fb-sheet')!;
    const r = container.getBoundingClientRect();
    const cs = getComputedStyle(container);
    const ox = r.left + parseFloat(cs.paddingLeft);
    const oy = r.top + parseFloat(cs.paddingTop);
    const nodes = [...root.querySelectorAll<HTMLElement>('.fb-title, .fb-description, .fb-section-title, .fb-field')];
    const boxes = nodes.map((n) => {
      const b = n.getBoundingClientRect();
      const kind = n.classList.contains('fb-field') ? `field:${n.dataset.type}` : n.className.split(' ')[0]!;
      return { kind, text: (n.textContent ?? '').trim().slice(0, 24), x: b.left - ox, y: b.top - oy, w: b.width, h: b.height };
    });
    return { boxes, repeaterIndex: boxes.findIndex((b) => b.kind === 'field:repeater') };
  }, host);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => document.querySelector('#render fb-renderer')?.shadowRoot?.querySelector('.fb-field'));
  await page.waitForFunction(() => document.querySelector('#print div')?.shadowRoot?.querySelector('.fb-field'));
  await page.evaluate(() => document.fonts.ready);
});

const printHost = '#print > div';

test('renderer dan print: posisi dan lebar blok sama', async ({ page }, info) => {
  const left = await collect(page, '#render fb-renderer');
  const right = await collect(page, printHost);

  expect(left.boxes.map((b) => b.kind)).toEqual(right.boxes.map((b) => b.kind));
  expect(left.boxes.length).toBeGreaterThan(8);

  const mismatches: string[] = [];
  const cmp = (label: string, a: number, b: number) => {
    if (Math.abs(a - b) > TOLERANCE) mismatches.push(`${label}: renderer ${a.toFixed(1)} ≠ print ${b.toFixed(1)}`);
  };
  left.boxes.forEach((a, i) => {
    const b = right.boxes[i]!;
    const name = `#${i} ${a.kind} "${a.text}"`;
    cmp(`${name} x`, a.x, b.x);
    cmp(`${name} lebar`, a.w, b.w);
    // Setelah tabel, posisi vertikal ikut bergeser; hanya yang sebelumnya dibandingkan.
    if (left.repeaterIndex < 0 || i < left.repeaterIndex) {
      cmp(`${name} y`, a.y, b.y);
      cmp(`${name} tinggi`, a.h, b.h);
    }
  });

  await info.attach('renderer.png', { body: await page.locator('#render').screenshot(), contentType: 'image/png' });
  await info.attach('print.png', { body: await page.locator('#print').screenshot(), contentType: 'image/png' });
  expect(mismatches, mismatches.join('\n')).toEqual([]);
});

test('isolasi: CSS agresif milik host tidak masuk ke renderer maupun print', async ({ page }) => {
  const style = (host: string) =>
    page.evaluate((sel) => {
      const root = document.querySelector(sel)!.shadowRoot!;
      const label = getComputedStyle(root.querySelector('.fb-label')!);
      const input = getComputedStyle(root.querySelector('.fb-input, .fb-static')!);
      return {
        labelFont: label.fontFamily,
        labelColor: label.color,
        inputBorder: input.borderTopStyle,
        inputBg: input.backgroundColor,
      };
    }, host);

  for (const host of ['#render fb-renderer', printHost]) {
    const s = await style(host);
    expect(s.labelFont, host).not.toContain('Georgia');
    expect(s.labelColor, host).not.toBe('rgb(204, 0, 0)');
    expect(s.inputBorder, host).toBe('solid');
    expect(s.inputBg, host).not.toBe('rgb(255, 255, 0)');
  }
});

test('nilai tampil sama di renderer (kontrol) dan print (teks statis)', async ({ page }) => {
  const text = (loc: Locator) => loc.evaluate((el) => el.shadowRoot!.textContent ?? '');
  const printed = await text(page.locator(printHost));
  expect(printed).toContain('Budi Santoso');
  expect(printed).toContain('Jakarta Pusat');
  expect(printed).toContain('Pensil');
  const value = await page.evaluate(() => {
    const el = document.querySelector('#render fb-renderer')!.shadowRoot!.querySelector<HTMLInputElement>('#fb-nama')!;
    return el.value;
  });
  expect(value).toBe('Budi Santoso');
});
