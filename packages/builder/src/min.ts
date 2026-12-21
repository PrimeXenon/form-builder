// Titik masuk build `.min.js` (berkas tunggal, dipakai lewat <script type="module">):
// elemen terdaftar otomatis begitu berkas dimuat, dan API tetap bisa diimpor.
// Pemanggilan eksplisit (bukan `import './register.js'`): `sideEffects` di package.json membuat bundler
// membuang impor yang hanya berefek samping.
import { defineBuilder } from './element.js';

defineBuilder();

export * from './index.js';
