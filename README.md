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

### 1. Install Tampermonkey

1. Install Tampermonkey versi stabil dari [halaman untuk Chrome](https://www.tampermonkey.net/index.php?browser=chrome) atau [halaman untuk Edge](https://www.tampermonkey.net/index.php?browser=edge).
2. Jika browser meminta izin menjalankan *userscript*, buka **Kelola ekstensi / Manage extension** untuk Tampermonkey dan aktifkan **Allow User Scripts** jika tersedia. Ikuti [panduan izin Tampermonkey](https://www.tampermonkey.net/faq.php?locale=en&q=Q209) jika tampilannya berbeda.

Jika Tampermonkey sudah terInstall dan aktif, langsung ke langkah berikut.

### 2. Install Paket HIS RSCM

1. Di browser tempat Tampermonkey terInstall, masuk ke GitHub dengan akun yang sudah diberi akses ke repositori privat ini.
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

1. Buka EMR, masukkan nomor rekam medis untuk pasien yang dituju.
2. Klik **SOAP Dokter** untuk menampilkan seluruh input **SOAP - DOKTER**.
3. Klik **Laboratorium** atau **Radiologi** untuk menyaring hasil laboratorium atau radiologi. Klik tombol yang sama sekali lagi untuk membuka rincian hasil.
4. Bila perlu membuat ringkasan untuk CPOE Transfusi Darah, klik **Ambil data CPOE Transfusi Darah**. Langkah berikutnya dijelaskan di bagian [CPOE Transfusi Darah](#menu-CPOE-transfusi-darah)
5. Bila perlu membuat ringkasan untuk koding, klik **Ambil data koding**. Panel akan menampilkan identitas pasien, daftar masalah, dan tarif simulasi INA-CBG serta tagihan RS bila tersedia. Hasil juga disalin ke clipboard jika izin browser mengizinkan.

Pengambilan data koding dan CPOE transfusi darah mungkin gagal mengambil data untuk ruang rawat, nama DPJP, berat badan, dan daftar masalah. Harap ekstrak secara manual jika pengambilan data otomatis gagal.

### Menu CPOE Laboratorium PK

1. Buka **CPOE**, pilih **Lab PK New**, isi isian formulir pertama seperti biasa, lalu lanjut ke tahap pemilihan pemeriksaan.
2. Pada panel Lab PK, pilih template dan klik **Muat template**. Skrip akan membuka tab **New Reguler Laboratorium 2026 [LA]** dan memilih pemeriksaan yang sesuai dengan template.
3. Periksa **Item Dipilih**. Tambah atau hapus pemeriksaan sesuai kebutuhan, lalu klik **Submit** di HIS.

Klik **Sync** jika ingin mengambil daftar template terbaru. **Reset form** menghapus seluruh pilihan pemeriksaan pada formulir aktif, termasuk pilihan yang Anda masukkan sendiri.

### Menu CPOE - Instruksi Farmakologi Ranap

1. Buka **CPOE**, pilih **Instruksi Farmakologi Ranap** dan siapkan formulir obat nonracikan untuk kunjungan yang aktif.
2. Jika daftar template masih kosong, klik **Sync**. Pilih template, klik **Muat template**, lalu tunggu sampai panel menampilkan hasil.
3. Panel secara otomatis akan mengubah *Approve BY* menjadi **BY PHONE DPJP**. Pastikan field *Approve BY* sudah berubah.
4. Periksa obat, dosis, frekuensi, rute, depo, dan DPJP. Lengkapi kolom wajib yang masih kosong, tanggapi dialog HIS jika muncul, lalu klik **Kirim** di HIS.

Gunakan **X Reset form** jika ingin mengosongkan baris obat di formulir yang sedang dibuka.

### Menu CPOE - Resep Rajal

1. Buka **CPOE**, pilih **Resep Baru**, lalu klik **Resep Baru**.
2. Sesuaikan setting resep, centang manual jika *Resep Cito* atau *Resep Pulang*.
3. Klik **Lanjut** sampai kolom **Obat** muncul. Jika form masih belum benar, maka tombol **Load** akan berwarna abu-abu dan tidak bisa diklik.
4. Di panel Paket Resep, klik **Sync** jika daftar template masih kosong. Pilih template, lalu klik **Load**.
5. Tinjau obat yang ditambahkan atau diperbarui di draf. Periksa jumlah, dosis, aturan pakai, stok, dan catatan resep. Setelah sesuai, klik **Kirim** di HIS.

**X Reset form** menghapus semua item obat dari draf aktif, termasuk obat yang Anda tambahkan secara manual. Gunakan hanya jika isi draf memang hendak dikosongkan.

### Menu CPOE Transfusi Darah

CPOE Transfusi Darah seringkali memakan waktu yang banyak karena form memiliki *time-out* yang relatif singkat. Fitur inii bertujuan untuk mempermudah pengisian CPOE Transfusi Darah agar pengisian dapat berlangsung cepat sehingga tidak *time-out*

1. Buka **EMR** pasien, lalu klik **Ambil data CPOE Transfusi Darah** jika tombol itu tersedia pada panel EMR Anda.
2. Buka **CPOE → Transfusi Darah** dan pastikan pasien serta kunjungannya sesuai.
3. Tempel hasil salinan ke panel **Prefill Transfusi** di kiri bawah.
4. Klik **Terapkan**.
5. Pastikan semua informasi benar. Lengkapi kolom wajib sesuai data pasien yang sebenarnya.
6. Klik **Lanjut**, lalu isi keperluan transfusi darah di HIS.

Jika terdapat informasi yang gagal ditampilkan (mis. berat badan, hemoglobin, jumlah trombosit, dan nama DPJP), harap ekstraksi data secara manual dengan format di bawah, lalu lanjutkan dari langkah 2. Pastikan seluruh informasi yang diambil benar

   ```text
   Diagnosis (Naratif):
   [diagnosis pasien]

   Hb: [angka dalam g/dL]
   Trombosit: [jumlah absolut per µL]
   Berat Badan (kg): [angka dalam kg]
   Nama DPJP: [nama sesuai daftar di HIS]
   ```

### Penguncian saat *idle* dan fitur *cut*, *copy*, dan *paste*.

Script ini secara otomatis mematikan fitur *Penguncian HIS* setiap beberapa menit, sehingga Anda tidak perlu memasukkan password atau menggerakan cursor untuk dapat melihat layar setiap beberapa menit. Script ini juga memungkinkan fitur *cut, copy, dan paste* tanpa menyalakan dan mematikan Javascript.

## Hak cipta dan izin penggunaan

© 2026 Gilbert Lazarus. Anda dapat memasang dan menggunakan paket sesuai [izin penggunaan](LICENSE.md). Repositori ini privat dan hanya dapat diakses oleh pengguna yang telah diberi akses.
