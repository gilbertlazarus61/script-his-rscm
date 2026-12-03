# Script HIS RSCM

Paket ini menambahkan panel bantu untuk **Lab PK, Instruksi Farmakologi Ranap, Resep Rajal, EMR, dan Transfusi Darah**. Panel untuk tiap fitur muncul saat Anda membuka menu HIS yang sesuai.

[Dukung pengembangan atau kirim masukan](#dukung-pengembang)

## Dukung pengembang

Dukungan bersifat sukarela. Panel **Dukung pengembang** tampil otomatis di kanan bawah pada setiap tab yang membuka `hisfs.rscm.co.id`, termasuk halaman di luar menu EMR. Seret judul panel untuk memindahkannya. Klik **QRIS dan rekening** untuk membuka atau menutup rincian pembayaran. Panel tetap terlihat ketika rinciannya ditutup.

Di dalam panel tersedia QRIS sementara dari Xendit atas nama **TUAN NYONYA**, serta rekening BCA dan BNI atas nama **Gilbert Lazarus**. Periksa nama penerima di aplikasi pembayaran sebelum mengirim dana. Anda juga dapat membuka rincian lewat **Tampermonkey → Dukung pengembang**.

Untuk saran dan masukan, hubungi [WhatsApp](https://wa.me/628159896965) atau [drgilbertlazarus@gmail.com](mailto:drgilbertlazarus@gmail.com). Saat melaporkan kendala, sebutkan menu yang dibuka dan pesan yang muncul. Hapus informasi yang dapat mengidentifikasi pasien dari tangkapan layar atau contoh yang Anda kirim.

## Penggunaan dan tanggung jawab

- Bagikan tautan resmi secara bertanggung jawab kepada rekan yang berwenang menggunakan HIS. Perubahan pada tampilan atau alur HIS dapat membuat skrip berhenti berfungsi. Gunakan tautan resmi untuk mendapatkan panduan dan versi terbaru.
- Pilih pasien dan kunjungan yang benar sebelum memakai panel. Periksa seluruh isian sebelum melanjutkan, menyimpan, atau mengirim formulir. Paket ini membantu pekerjaan administratif. Penilaian klinis dan tanggung jawab atas isian tetap berada pada pengguna. Kreator tidak bertanggung jawab atas kesalahan input, sejauh diizinkan oleh ketentuan yang berlaku.

## Panduan instalasi

### 1. Pasang Tampermonkey

1. Pasang Tampermonkey versi stabil dari [halaman untuk Chrome](https://www.tampermonkey.net/index.php?browser=chrome) atau [halaman untuk Edge](https://www.tampermonkey.net/index.php?browser=edge).
2. Jika browser meminta izin menjalankan *userscript*, buka **Kelola ekstensi / Manage extension** untuk Tampermonkey dan aktifkan **Allow User Scripts** jika tersedia. Ikuti [panduan izin Tampermonkey](https://www.tampermonkey.net/faq.php?locale=en&q=Q209) jika tampilannya berbeda.

Jika Tampermonkey sudah terpasang dan aktif, langsung ke langkah berikut.

### 2. Pasang Paket HIS RSCM

1. Di browser tempat Tampermonkey terpasang, masuk ke GitHub dengan akun yang sudah diberi akses ke repositori privat ini.
2. Buka [**tautan pemasangan Paket HIS RSCM**](https://github.com/gilbertlazarus61/his-rscm-scripts/raw/refs/heads/main/Paket-HIS-RSCM.user.js), lalu klik **Install** pada layar Tampermonkey.
3. Buka HIS. Jika halaman HIS sudah terbuka, muat ulang. Jika ada versi lama yang menjalankan fungsi yang sama, nonaktifkan versi lama agar panel tidak muncul ganda.

#### Jika tautan langsung gagal

Buka **Tampermonkey → Dashboard → Utilities**. Pada bagian **URL / Import from URL**, tempel alamat di bawah, lalu klik **Import** dan **Install**. Jika tab **Utilities** belum terlihat, pilih **Beginner** di **Settings → Config Mode**.

```text
https://github.com/gilbertlazarus61/his-rscm-scripts/raw/refs/heads/main/Paket-HIS-RSCM.user.js
```

Jika GitHub menampilkan **404**, periksa akun dan izin akses repositori. Jika akun Anda dapat membuka repositori tetapi pemasangan tetap gagal, hubungi pengembang dan sertakan pesan yang muncul. Gunakan tautan resmi yang sama untuk memperbarui paket.

## Cara pakai di HIS

| Menu HIS | Panel atau tombol |
| --- | --- |
| EMR | **SOAP Dokter**, **Laboratorium**, **Radiologi**, **Ambil data koding** |
| CPOE Lab PK | **Muat template**, **Sync**, **Reset form** |
| CPOE Instruksi Farmakologi Ranap | **Muat template**, **Sync**, **X Reset form** |
| CPOE Resep Rajal | **Muat template**, **Sync**, **X Reset form** |
| CPOE Transfusi Darah | **Prefill Transfusi → Terapkan** |

### Menu EMR

1. Buka EMR, masukkan nomor rekam medis pasien, lalu periksa identitas yang tampil.
2. Klik **SOAP Dokter** untuk menerapkan filter catatan dokter.
3. Klik **Laboratorium** atau **Radiologi** untuk menyaring hasil. Klik tombol yang sama sekali lagi untuk membuka rincian hasil yang sudah dimuat.
4. Klik **Ambil data koding** untuk menyalin nama, usia, nomor rekam medis, daftar masalah dari SOAP dokter, tarif simulasi INA-CBG, dan tagihan RS. Periksa hasilnya sebelum digunakan. Jika data yang diperlukan belum ditemukan, periksa kembali di HIS.

### Menu CPOE Laboratorium PK

1. Buka **CPOE → Lab PK New**. Isi formulir tahap pertama, lalu lanjutkan ke pemilihan pemeriksaan.
2. Pilih template di panel Lab PK, lalu klik **Muat template**. Skrip memilih pemeriksaan pada tab **New Reguler Laboratorium 2026 [LA]**.
3. Tinjau **Item Dipilih**, sesuaikan pemeriksaan yang diperlukan, lalu klik **Submit** di HIS.

Klik **Sync** untuk mengambil daftar template terbaru. **Reset form** menghapus semua pilihan pemeriksaan di formulir aktif, termasuk pilihan yang ditambahkan manual.

### Menu CPOE - Instruksi Farmakologi Ranap

1. Buka **CPOE → Instruksi Farmakologi Ranap** dan siapkan formulir obat nonracikan pada kunjungan yang benar.
2. Klik **Sync** jika daftar template masih kosong. Pilih template, lalu klik **Muat template**.
3. Pilih **Approve By** secara manual sesuai persetujuan yang benar-benar diberikan. Periksa obat, dosis, frekuensi, rute, depo, dan DPJP. Lengkapi kolom wajib dan tanggapi dialog HIS sebelum klik **Kirim**.

Klik **X Reset form** jika ingin mengosongkan baris obat pada formulir aktif.

### Menu CPOE - Resep Rajal

1. Buka **CPOE → Resep Baru**, lalu klik **Resep Baru** pada halaman resep.
2. Sesuaikan pengaturan resep. Centang **Resep Cito** atau **Resep Pulang** secara manual bila diperlukan.
3. Klik **Lanjut** sampai kolom **Obat** muncul. Tombol **Muat template** dapat digunakan setelah draf resep aktif.
4. Klik **Sync** jika daftar template masih kosong. Pilih template, lalu klik **Muat template**.
5. Periksa obat yang ditambahkan atau diperbarui, termasuk jumlah, dosis, aturan pakai, stok, dan catatan resep. Setelah semua isian sesuai, klik **Kirim** di HIS.

**X Reset form** menghapus semua obat dari draf aktif, termasuk obat yang ditambahkan manual.

### Menu CPOE Transfusi Darah

1. Buka EMR pasien dan siapkan diagnosis, Hb, jumlah trombosit absolut, berat badan, dan nama DPJP. Jika panel EMR terpisah yang Anda gunakan memiliki tombol **Ambil data CPOE Transfusi Darah**, gunakan hasil salinannya dan pastikan formatnya sesuai dengan contoh di bawah.
2. Buka **CPOE → Transfusi Darah**. Pastikan pasien dan kunjungan yang dipilih sudah benar.
3. Tempel data ke panel **Prefill Transfusi** di kiri bawah, lalu klik **Terapkan**.
4. Periksa hasil pengisian dan lengkapi semua kolom wajib. Klik **Lanjut**, lalu isi keperluan transfusi di HIS.

Gunakan format berikut. Masukkan jumlah trombosit absolut sebagai bilangan bulat dan gunakan nama DPJP sesuai daftar di HIS.

```text
Diagnosis (Naratif):
[diagnosis pasien]

Hb: [angka dalam g/dL]
Trombosit: [jumlah absolut per µL, masukkan angka saja]
Berat Badan (kg): [angka dalam kg]
Nama DPJP: [nama sesuai daftar di HIS]
```

### Penguncian saat HIS tidak aktif

Jika sesi HIS terkunci, buka kembali melalui layar resmi HIS dengan akun Anda.

## Hak cipta dan izin penggunaan

© 2026 Gilbert Lazarus. Anda dapat memasang dan menggunakan paket sesuai [izin penggunaan](LICENSE.md). Repositori ini privat dan hanya dapat diakses oleh pengguna yang telah diberi akses.
