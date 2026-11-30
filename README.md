# zan-web (percobaan)

Port Zandronum 3.2.1 ke browser (WebAssembly).

- main sendiri dengan doom2.wad milikmu (tidak diunggah)
- multiplayer lewat helper lokal (relay WebSocket <-> UDP, tanpa VPS)
- hanya file wajib (WAD/pk3) yang diunduh, disimpan di memori, hilang saat keluar
- efek suara, lihat dengan mouse, pengaturan dan savegame tersimpan di browser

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
Source: cabang stable Zandronum 3.2.1 (mirror github.com/DrinkyBird/zandronum, commit dipatok).

## Server publik: belum bisa

Server hanya menerima klien dengan versi dan nomor build yang sama persis.
Nomor build = waktu commit rilis resmi 3.2.1 (detik Unix), yang belum diketahui.
Isi angkanya di `web/revision.txt` lalu push; build akan memakai versi "3.2.1".
Ini klien tidak resmi: pastikan admin server mengizinkannya.

## Sudah diuji (Chromium headless)

Menu, MAP01, gerak, tembak, mouse look, efek suara, savegame setelah muat ulang,
dan multiplayer dengan server 3.2.1-alpha yang dibuild dari source yang sama.

Belum: musik, OpenGL (hanya renderer software), server publik, Chromebook asli.

## Mencoba lewat GitHub Pages
Versi Pages hanya untuk main sendiri.
Settings > Pages > Source: Deploy from a branch > branch `build-output`, folder `/ (root)`.
Jangan pernah menambahkan file WAD ke repo.
