# zan-web (tahap awal)

Belum bisa main: engine Zandronum belum diporting. Yang ada:
- cek server publik: file wajib vs opsional + MD5
- unduh hanya file wajib (WAD/pk3) ke memori, hapus saat keluar
- relay WebSocket <-> UDP untuk engine nanti (jalan di PC sendiri, tanpa VPS)

## Menjalankan (butuh Node.js 22 atau lebih baru, tanpa npm install)

    node helper.js --mirror https://alamat-mirror/folder/

Buka http://localhost:8080 lalu isi alamat:port server.
--mirror boleh diulang. File dicari dengan nama huruf kecil.
Pakai hanya mirror untuk file yang boleh dibagikan. IWAD tidak diunduh.

## Tes

    node --test

## Sudah / belum diverifikasi
- Kompresi paket: cocok dengan kode C++ asli pada 3000 data acak.
- Query dan relay: hanya diuji dengan server tiruan, BELUM dengan server asli.

## Build engine

GitHub Actions (.github/workflows/build.yml). Log hasil build ada di branch `build-logs`.
Source engine diambil dari github.com/TorrSamaho/zandronum (commit dipatok, versi 3.3-alpha).
