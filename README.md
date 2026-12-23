# Project NEXA

**NEXA — Numerical Exploration and eXtended-reality Assistant**

Prototipe web pembelajaran metode numerik dengan visualisasi fungsi dan iterasi pencarian akar. Antarmuka berbahasa Indonesia dan dapat digunakan melalui desktop atau perangkat seluler.

## Fitur

- Masukkan fungsi satu variabel atau pilih contoh.
- Biseksi, Regula Falsi, dan Newton–Raphson.
- Grafik fungsi, interval pengurung, garis secan atau garis singgung, serta estimasi akar.
- Kontrol langkah maju, mundur, awal, dan putar otomatis.
- Tabel iterasi, residual, perubahan estimasi, toleransi, dan batas iterasi.
- Validasi input dan pesan ketika metode gagal atau mencapai batas iterasi.

## Jalankan lokal

Butuh Node.js 20 atau lebih baru.

~~~bash
npm ci
npm run dev
~~~

Buka http://localhost:3000. Untuk port lain gunakan PORT=3001 npm run dev.

~~~bash
npm test
npm run build
~~~

## Vercel

Impor repository ini di Vercel dan pilih root repository. Konfigurasi vercel.json menetapkan perintah build npm run build dan direktori output dist. Tidak diperlukan variabel lingkungan, layanan eksternal, atau kunci API.

## Sintaks fungsi

Gunakan x, angka, +, -, *, /, ^, tanda kurung, pi, e, dan fungsi sin, cos, tan, asin, acos, atan, sinh, cosh, exp, ln, log, sqrt, abs. Sudut memakai radian. ln adalah logaritma natural dan log adalah basis 10. Perkalian implisit seperti 2x dan (x+1)(x-1) didukung.

Contoh: x^3 - x - 2, cos(x) - x, exp(x) - 3.

## Catatan numerik

Biseksi dan Regula Falsi memerlukan fungsi kontinu pada interval dengan tanda endpoint berlainan, kecuali endpoint sudah merupakan akar. Pemeriksaan tanda saja tidak membuktikan kontinuitas. Kriteria berhenti prototipe adalah |f(x)| <= toleransi. Residual kecil tidak selalu menjamin galat akar kecil. Newton–Raphson memakai turunan beda hingga pusat dan dapat gagal jika turunan mendekati nol atau tebakan keluar dari domain.

## Cakupan

Versi ini adalah prototipe web 2D interaktif. Tampilan headset VR/AR melalui WebXR belum diimplementasikan. NEXA adalah identitas pemandu pembelajaran yang direncanakan; tidak ada integrasi AI atau layanan eksternal.
