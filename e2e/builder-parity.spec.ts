import { expect, test } from '@playwright/test';

/**
 * Builder (kanvas) vs renderer: dengan lebar konten yang sama, tinggi dan jarak tiap blok harus sama,
 * karena keduanya memakai FormView dan stylesheet yang sama. Lapisan seleksi builder bersifat absolut
 * sehingga tidak boleh menggeser tata letak. Skema tanpa kondisi (builder menampilkan semua field).
 */

const TOLERANCE = 1.5;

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

test('builder dan renderer: tinggi dan jarak blok sama pada lebar konten yang sama', async ({ page }, info) => {
  await page.setViewportSize({ width: 1800, height: 1600 }); // kanvas builder cukup lebar
  await page.goto('/builder.html');
  await page.waitForFunction(() => document.querySelector('fb-builder')?.shadowRoot?.querySelector('.fb-form'));

  // Muat skema ke builder, lalu samakan lebar konten renderer dengan lebar konten kanvas builder.
  const width = await page.evaluate((s) => {
    const builder = document.querySelector<any>('fb-builder')!;
    const renderer = document.querySelector<any>('fb-renderer')!;
    builder.schema = s;
    renderer.schema = s;
    const w = builder.shadowRoot.querySelector('.fb-form').getBoundingClientRect().width;
    const box = renderer.parentElement as HTMLElement;
    box.style.cssText = `width:${w}px;padding:0;box-sizing:content-box;margin:0`;
    return w;
  }, schema);
  expect(width).toBeGreaterThan(300);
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
