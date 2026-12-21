import { expect, test, type Page } from '@playwright/test';

/**
 * Builder (kanvas) vs renderer: pada kertas dan zoom yang sama, tinggi dan jarak tiap blok harus sama,
 * karena keduanya memakai FormView dan stylesheet yang sama. Lapisan seleksi builder bersifat absolut
 * sehingga tidak boleh menggeser tata letak. Skema tanpa kondisi (builder menampilkan semua field).
 */

const TOLERANCE = 1.5;

/** Halaman demo hanya berisi builder; renderer pembanding dipasang di bawahnya. */
async function addRenderer(page: Page) {
  await page.evaluate(() => {
    const box = document.createElement('div');
    box.style.cssText = 'width:900px;height:50vh;margin-top:16px';
    const el = document.createElement('fb-renderer');
    el.setAttribute('no-submit', '');
    el.style.cssText = 'display:block;height:100%';
    box.append(el);
    document.body.append(box);
  });
}

const schema = {
  schemaVersion: 1,
  title: 'Formulir Uji',
  description: 'Deskripsi form yang cukup panjang agar bisa membungkus ke baris berikutnya pada lebar sempit.',
  fields: [
    {
      type: 'section',
      id: 'diri',
      label: 'Data Diri',
      children: [
        { type: 'text', id: 'nama', label: 'Nama lengkap', required: true, description: 'Sesuai KTP.' },
        { type: 'number', id: 'umur', label: 'Umur' },
        { type: 'date', id: 'lahir', label: 'Tanggal lahir' },
        { type: 'text', id: 'alamat', label: 'Alamat', multiline: true },
        { type: 'select', id: 'status', label: 'Status', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
        { type: 'select', id: 'hobi', label: 'Hobi', multiple: true, options: [{ value: 'a', label: 'Membaca' }, { value: 'b', label: 'Musik' }] },
      ],
    },
    { type: 'checkbox', id: 'setuju', label: 'Saya setuju', required: true },
  ],
};

interface Box { kind: string; text: string; y: number; h: number }

test('builder dan renderer: tinggi dan jarak blok sama pada kertas dan zoom yang sama', async ({ page }, info) => {
  await page.setViewportSize({ width: 1800, height: 1600 }); // kanvas builder cukup lebar
  await page.goto('/builder.html');
  await page.waitForFunction(() => document.querySelector('fb-builder')?.shadowRoot?.querySelector('.fb-form'));
  await addRenderer(page);

  // Keduanya lembar A4 dengan margin yang sama; pada zoom 100% lebar konten sama persis tanpa penyesuaian apa pun.
  const width = await page.evaluate((s) => {
    const builder = document.querySelector<any>('fb-builder')!;
    const renderer = document.querySelector<any>('fb-renderer')!;
    builder.schema = s;
    renderer.schema = s;
    renderer.zoom = 1;
    builder.shadowRoot.querySelector('.fb-zoom-value').click();
    return builder.shadowRoot.querySelector('.fb-form').getBoundingClientRect().width;
  }, schema);
  expect(width).toBeCloseTo((180 * 96) / 25.4, 0); // A4 210 mm − 2 × 15 mm
  await page.evaluate(() => document.fonts.ready);

  const collect = (selector: string) =>
    page.evaluate((sel) => {
      const root = document.querySelector<HTMLElement>(sel)!.shadowRoot!;
      const form = root.querySelector<HTMLElement>('.fb-form')!;
      const top = form.getBoundingClientRect().top;
      const nodes = [...form.querySelectorAll<HTMLElement>('.fb-title, .fb-description, .fb-section-title, .fb-field')]
        // pembungkus builder membuat salinan pembungkus; hanya blok FormView asli yang dihitung
        .filter((n) => !n.closest('.fbb-toolbar'));
      return nodes.map((n) => {
        const b = n.getBoundingClientRect();
        const kind = n.classList.contains('fb-field') ? `field:${n.dataset.type}` : n.className.split(' ')[0]!;
        return { kind, text: (n.textContent ?? '').trim().slice(0, 20), y: b.top - top, h: b.height };
      });
    }, selector);

  const left: Box[] = await collect('fb-builder');
  const right: Box[] = await collect('fb-renderer');
  expect(left.map((b) => b.kind)).toEqual(right.map((b) => b.kind));
  expect(left.length).toBeGreaterThan(8);

  const mismatches: string[] = [];
  left.forEach((a, i) => {
    const b = right[i]!;
    for (const key of ['y', 'h'] as const) {
      if (Math.abs(a[key] - b[key]) > TOLERANCE) {
        mismatches.push(`#${i} ${a.kind} "${a.text}" ${key}: builder ${a[key].toFixed(1)} ≠ renderer ${b[key].toFixed(1)}`);
      }
    }
  });
  await info.attach('builder.png', { body: await page.locator('fb-builder').screenshot(), contentType: 'image/png' });
  expect(mismatches, mismatches.join('\n')).toEqual([]);
});
