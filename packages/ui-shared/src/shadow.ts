const sheetCache = new Map<string, CSSStyleSheet>();

/**
 * Pasang CSS ke shadow root. Memakai constructable stylesheet bila didukung,
 * jika tidak (browser lama / environment test) memakai elemen <style>.
 */
export function adoptCss(root: ShadowRoot, css: string): void {
  try {
    if ('adoptedStyleSheets' in root && typeof CSSStyleSheet !== 'undefined' && 'replaceSync' in CSSStyleSheet.prototype) {
      let sheet = sheetCache.get(css);
      if (!sheet) {
        sheet = new CSSStyleSheet();
        sheet.replaceSync(css);
        sheetCache.set(css, sheet);
      }
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
      return;
    }
  } catch {
    // jatuh ke <style>
  }
  const style = document.createElement('style');
  style.textContent = css;
  root.append(style);
}

/**
 * Siapkan shadow root pada `host` dan kembalikan elemen tempat UI dirender.
 * UI dirender ke dalam <div>, bukan langsung ke shadow root, supaya <style>
 * fallback tidak ikut terhapus oleh Preact.
 */
export function createShadowMount(host: HTMLElement, css: string): HTMLElement {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  adoptCss(root, css);
  const mount = document.createElement('div');
  mount.className = 'fb-root';
  root.append(mount);
  return mount;
}
