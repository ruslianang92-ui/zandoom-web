# zan-web (percobaan)

Port Zandronum 3.2.1 ke browser (WebAssembly).

- main sendiri dengan doom2.wad milikmu (tidak diunggah)
- multiplayer lewat helper lokal (relay WebSocket <-> UDP, tanpa VPS)
- hanya file wajib (WAD/pk3) yang diunduh, disimpan di memori, hilang saat keluar
- OpenGL (lewat gl4es ke WebGL): lihat atas-bawah dengan kamera 3D asli; bisa dimatikan
- efek suara, musik (synth OPL), lihat dengan mouse, pengaturan dan savegame tersimpan

## Menjalankan (butuh Node.js 22 atau lebih baru, tanpa npm install)

    node helper.js --mirror https://alamat-mirror/folder/

Sebelumnya, taruh isi branch `build-output` di folder `engine/`.
Buka http://localhost:8080/play.html, isi alamat:port server, lalu pilih doom2.wad.
Tekan Esc untuk melepas mouse sebelum mengklik "Keluar & hapus file server".
--mirror boleh diulang. File dicari dengan nama huruf kecil.
Pakai hanya mirror untuk file yang boleh dibagikan. IWAD tidak diunduh.
File hanya dilewati bila admin server memuatnya dengan `-optfile`; file lain wajib diunduh.

## Tes

    node --test

## Build engine

GitHub Actions (.github/workflows/build.yml). Log hasil build ada di branch `build-logs`.
Source: commit rilis resmi Zandronum 3.2.1 (mirror github.com/DrinkyBird/zan-mirror-test).
OpenGL: github.com/ptitSeb/gl4es dan github.com/ptitSeb/GLU (commit dipatok di workflow).

## Server publik: belum diuji

Build memakai versi "3.2.1" dan nomor build rilis resmi (`web/revision.txt`),
tetapi belum pernah disambungkan ke server publik sungguhan.
Ini klien tidak resmi: pastikan admin server mengizinkannya.

## Sudah diuji (Chromium headless, grafis ditiru perangkat lunak)

Menu, MAP01, gerak, tembak, lihat atas-bawah (OpenGL dan software), efek suara,
musik, savegame setelah muat ulang, dan multiplayer dengan server 3.2.1 yang
dibuild dari source yang sama.

Belum: server publik, Chromebook asli, kecepatan dengan GPU asli, mod besar.

## Mencoba lewat GitHub Pages
Versi Pages hanya untuk main sendiri.
Settings > Pages > Source: Deploy from a branch > branch `build-output`, folder `/ (root)`.
Jangan pernah menambahkan file WAD ke repo.

## Renderer GPU (kamera 3D asli tanpa OpenGL)

Pilihan bawaan di halaman. Mesin tetap software (logika, BSP, daftar sprite, status bar, senjata), tapi
tidak menggambar lantai/atap/langit: geometri level (dinding, poligon lantai dari BSP, tinggi sektor,
tekstur, sprite) dikirim ke halaman dan digambar oleh WebGL sederhana (`startGpu` di `web/play.html`,
ekspor di `web/zan.patch` pada `r_main.cpp`). Tidak memakai gl4es, sehingga bebas dari bug lantai bolong di GPU PowerVR.

Belum ada: efek 3D floor, lereng pada dinding, partikel, voxel, kabut berwarna, sprite aditif/bayangan yang akurat,
dan area dinding/tekstur bertopeng yang rumit. Dinding masih dihitung CPU oleh mesin (belum dimatikan).
