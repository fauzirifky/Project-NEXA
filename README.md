# NEXA

**Numerical Exploration and eXtended-reality Assistant**

Observatorium holografik 3D untuk mempelajari pencarian akar dengan Biseksi, Regula Falsi, dan Newton–Raphson. Dibangun dengan Three.js, WebGL, WebXR, dan Vite. Pemandu virtual berisi penjelasan berbasis aturan dan berjalan tanpa layanan AI.

## Menjalankan lokal

Gunakan Node.js 22.12 atau lebih baru dan npm.

```bash
npm ci
npm test
npm run dev
```

Buka alamat localhost yang ditampilkan Vite. Browser perlu mendukung WebGL.

## Perangkat

- **PC / laptop** — seret untuk melihat ke segala arah, WASD atau tombol panah untuk bergerak, roda mouse untuk zoom grafik.
- **Mobile / tablet** — geser untuk melihat, cubit untuk zoom, gunakan tombol arah untuk bergerak. Buka konsol untuk mengubah persamaan dan metode.
- **Headset VR** — buka lewat browser headset yang mendukung WebXR immersive-vr melalui HTTPS, pilih Headset VR lalu Masuk VR. Gerakkan kepala untuk melihat dan gunakan kontroler untuk memilih tombol pada konsol 3D. Dukungan perangkat dan izin ditentukan browser. Jika tidak terdeteksi, gunakan mode PC atau mobile. Siapkan persamaan dan parameter melalui konsol layar sebelum masuk VR.

Tombol Perangkat membuka pemilih perangkat. Reset pandangan mengembalikan posisi kamera desktop. Zoom memperbesar rentang grafik di sekitar estimasi iterasi aktif. Zoom otomatis meningkat selama iterasi berjalan. Grafik juga menyesuaikan skala vertikal agar perubahan lokal terlihat.

### Interaksi hologram — versi 3

Tiga stasiun objek melayang menggantikan papan kelas:

1. **Kurva keseluruhan** (kiri): domain awal dan jendela zoom aktif diberi penanda oranye.
2. **Detail akar** (tengah): kurva dapat didekati dari berbagai arah; titik a/b atau x₀ bisa disentuh, diklik dan diseret untuk memilih nilai awal. Klik garis biru untuk menempatkan titik yang aktif di pilihan *Titik yang diubah*.
3. **Konvergensi** (kanan): kurva `log10 |f(xₖ)|` dan `log10 |xₖ−xₖ₋₁|` dalam ruang 3D, tersinkron dengan iterasi.

Konsol memiliki slider iterasi, tombol navigasi kurva utuh/detail/galat, zoom `1×`/`32×`, zoom manual `+`/`−`, dan grafik residual serta selisih iterasi 2D untuk pembacaan yang presisi. Hologram menampilkan garis berketebalan dan titik-titik interaktif; sumbu kedalaman jejak iterasi menunjukkan urutan iterasi, **bukan dimensi fisik tambahan** pada kurva f(x).

*Catatan metodologis:* residual `|f(xₖ)|` tidak sama dengan galat akar sebenarnya `|xₖ−x*|`; galat aproksimasi yang ditampilkan adalah perubahan iterat `|xₖ−xₖ₋₁|`, bukan jaminan galat absolut terhadap akar. Turunan Newton tetap dihitung secara numerik.

**Identitas:** MA25-31017 Pemodelan Komputasi dan Analisis Numerik, Fakultas Sains, Program Studi Matematika, Institut Teknologi Sumatera (ITERA). Made with ♥ by [rifkyfauzi](https://github.com/fauzirifky).

## Persamaan dan metode

Masukkan bentuk f(x) = 0 sebagai ekspresi di kolom persamaan, misalnya `x^3 - x - 2`, `cos(x) - x`, atau `exp(x) - 3`. Fungsi yang tersedia mencakup sin, cos, tan, asin, acos, atan, exp, log, ln, sqrt, abs, sinh, cosh, tanh. Konstanta pi dan e tersedia. Gunakan radian untuk fungsi trigonometri.

Biseksi dan Regula Falsi memerlukan interval dengan perubahan tanda atau akar di ujung interval. Newton–Raphson menggunakan tebakan awal dan turunan numerik beda hingga pusat. Periksa residual, pesan penghentian, dan jejak perhitungan. Perubahan tanda pada fungsi tak kontinu tidak menjamin adanya akar.

## Vercel

Impor repository GitHub ke Vercel dan pilih preset Vite. Build command `npm run build`, output directory `dist`, dan Node.js 22 atau lebih baru. Tidak ada API key atau variabel lingkungan wajib. Konfigurasi dasar tersedia di vercel.json.

WebXR memerlukan secure context, umumnya HTTPS pada deployment Vercel. Akses lewat alamat IP LAN dengan HTTP dapat membatasi WebXR. Uji headset fisik dan kontroler pada deployment HTTPS.

## Git

```bash
git status
git add index.html src test package.json package-lock.json vercel.json .gitignore README.md
git commit -m "Add NEXA immersive 3D root-finding observatory"
git push origin main
```

Sesuaikan nama branch jika repository menggunakan branch lain.
