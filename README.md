# Script HIS RSCM

Paket ini menambahkan panel bantu untuk **CPOE Laboratorium PK, CPOE Resep Rajal, dan CPOE Instruksi Farmakologis Ranap**. Panel untuk tiap fitur muncul saat Anda membuka menu HIS yang sesuai.

[Dukung pengembangan atau kirim masukan](#dukung-pengembang)

## Dukung pengembang

Dukung pengembang via [Trakteer](https://trakteer.id/gilbert_lazarus) jika Anda menyukai konten ini. Dukungan bersifat sukarela dan akan digunakan untuk pengembangan konten ini.

Panel **Dukung pengembang** tampil otomatis di kanan bawah saat halaman `hisfs.rscm.co.id` dimuat. Klik **Sembunyikan** untuk menciutkan panel ke pojok kanan bawah. Arahkan kursor ke tombol **Dukung pengembang** untuk melihat panel kembali. Pada layar sentuh, ketuk tombol tersebut untuk membukanya.

Untuk saran dan masukan, hubungi [WhatsApp](https://wa.me/628159896965) atau [drgilbertlazarus@gmail.com](mailto:drgilbertlazarus@gmail.com). Saat melaporkan kendala, sebutkan menu yang dibuka dan pesan yang muncul. Hapus informasi yang dapat mengidentifikasi pasien dari tangkapan layar atau contoh yang Anda kirim.

## Penggunaan dan tanggung jawab

- Penyebaran script secara luas dan tidak bertanggung jawab berpotensi memperingatkan tim IT RSCM sehingga memicu perubahan tampilan atau alur HIS, yang dapat membuat skrip berhenti berfungsi. Gunakan tautan resmi untuk mendapatkan panduan dan versi terbaru.
- Pilih pasien dan kunjungan yang benar sebelum memakai panel. Periksa seluruh isian sebelum melanjutkan, menyimpan, atau mengirim formulir. Paket ini membantu pekerjaan administratif. Penilaian klinis dan tanggung jawab atas isian tetap berada pada pengguna. Kreator tidak bertanggung jawab atas kesalahan input, sejauh diizinkan oleh ketentuan yang berlaku.

## Panduan instalasi

### 1. Install Tampermonkey

1. Install Tampermonkey versi stabil dari [halaman untuk Chrome](https://www.tampermonkey.net/index.php?browser=chrome) atau [halaman untuk Edge](https://www.tampermonkey.net/index.php?browser=edge).
2. Jika browser meminta izin menjalankan *userscript*, buka **Kelola ekstensi / Manage extension** untuk Tampermonkey dan aktifkan **Allow User Scripts** jika tersedia. Ikuti [panduan izin Tampermonkey](https://www.tampermonkey.net/faq.php?locale=en&q=Q209) jika tampilannya berbeda.

Jika Tampermonkey sudah aktif, langsung ke langkah berikut.

### 2. Install Paket HIS RSCM

1. Di browser yang sudah memiliki Tampermonkey, masuk ke GitHub dengan akun yang sudah diberi akses ke repositori privat ini.
2. Buka [**tautan Install Script HIS RSCM**](https://github.com/gilbertlazarus61/script-his-rscm/raw/refs/heads/main/Paket-HIS-RSCM.user.js), lalu klik **Install** pada layar Tampermonkey.
3. Buka HIS. Jika halaman HIS sudah terbuka, muat ulang.

Jika tautan langsung tidak membuka layar Install, buka **Tampermonkey → Dashboard → Utilities**. Pada bagian **URL / Import from URL**, tempel alamat di bawah, lalu klik **Import** dan **Install**. Jika **Utilities** belum terlihat, pilih **Beginner** di **Settings → Config Mode**. Tautan ini memerlukan akses ke repositori privat.

```text
https://github.com/gilbertlazarus61/script-his-rscm/raw/refs/heads/main/Paket-HIS-RSCM.user.js
```

## Cara pakai di HIS

| Menu HIS | Panel atau tombol |
| --- | --- |
| CPOE > Lab PK | **Load**, **Sync**, **Reset form** |
| CPOE > Instruksi Farmakologi Ranap | **Load**, **Sync**, **X Reset form** |
| CPOE > Resep Rajal | **Load**, **Sync**, **X Reset form** |

### Menu CPOE Laboratorium PK

1. Buka **CPOE**, pilih **Lab PK New**, isi isian formulir pertama seperti biasa, lalu lanjut ke tahap pemilihan pemeriksaan.
2. Pada panel Lab PK, pilih template dan klik **Load**. Skrip akan membuka tab **New Reguler Laboratorium 2026 [LA]** dan memilih pemeriksaan yang sesuai dengan template.
3. Periksa **Item Dipilih**. Tambah atau hapus pemeriksaan sesuai kebutuhan, lalu klik **Submit** di HIS.

Klik **Sync** jika ingin mengambil daftar template terbaru. **Reset form** menghapus seluruh pilihan pemeriksaan pada formulir aktif, termasuk pilihan yang Anda masukkan sendiri.

### Menu CPOE Instruksi Farmakologis Ranap

1. Buka **CPOE**, pilih **Instruksi Farmakologi Ranap** dan siapkan formulir obat nonracikan untuk kunjungan yang aktif.
2. Jika daftar template masih kosong, klik **Sync**. Pilih template, klik **Load**, lalu tunggu sampai panel menampilkan hasil.
3. Periksa kolom **Approve By** dan pilih opsi yang sesuai dengan instruksi DPJP.
4. Periksa obat, dosis, frekuensi, rute, depo, dan DPJP. Lengkapi kolom wajib yang masih kosong, tanggapi dialog HIS jika muncul, lalu klik **Kirim** di HIS.

Gunakan **X Reset form** jika ingin mengosongkan baris obat di formulir yang sedang dibuka.

### Menu CPOE - Resep Rajal

1. Buka **CPOE**, pilih **Resep Baru**, lalu klik **Resep Baru**.
2. Sesuaikan setting resep, centang manual jika *Resep Cito* atau *Resep Pulang*.
3. Klik **Lanjut** sampai kolom **Obat** muncul. Jika form masih belum benar, maka tombol **Load** akan berwarna abu-abu dan tidak bisa diklik.
4. Di panel Paket Resep, klik **Sync** jika daftar template masih kosong. Pilih template, lalu klik **Load**.
5. Tinjau obat yang ditambahkan atau diperbarui di draf. Periksa jumlah, dosis, aturan pakai, stok, dan catatan resep. Setelah sesuai, klik **Kirim** di HIS.

**X Reset form** menghapus semua item obat dari draf aktif, termasuk obat yang Anda tambahkan secara manual. Gunakan hanya jika isi draf memang hendak dikosongkan.

### Cut, copy, dan paste

Gunakan pintasan bawaan browser pada kolom yang mendukungnya. Di Windows, tekan **Ctrl+X** untuk memotong, **Ctrl+C** untuk menyalin, atau **Ctrl+V** untuk menempel.

## Hak cipta dan izin penggunaan

© 2026 Gilbert Lazarus. Anda dapat memasang dan menggunakan paket sesuai [izin penggunaan](LICENSE.md). Penyebaran script secara luas dan tidak bertanggung jawab berpotensi memperingatkan tim IT RSCM sehingga memicu perubahan tampilan atau alur HIS, yang dapat membuat skrip berhenti berfungsi. Gunakan tautan resmi untuk mendapatkan panduan dan versi terbaru.
