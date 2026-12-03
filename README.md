# Paket HIS RSCM

Paket ini menambahkan panel bantu untuk **Lab PK, Instruksi Farmakologi Ranap, Resep Rajal, EMR, dan Transfusi Darah**. Cukup pasang satu berkas. Panel akan muncul saat Anda membuka menu HIS yang sesuai.

[Dukung pengembangan lewat QRIS BCA atau kirim masukan](#dukung-pengembang)

## Cara pasang

### 1. Pasang Tampermonkey

1. Buka [Tampermonkey untuk Chrome](https://www.tampermonkey.net/index.php?browser=chrome) atau [Tampermonkey untuk Edge](https://www.tampermonkey.net/index.php?browser=edge). Pilih versi stabil, lalu klik **Add to Chrome** atau **Get** dan konfirmasi pemasangan.
2. Klik kanan ikon Tampermonkey di bilah browser, pilih **Kelola ekstensi / Manage extension**, lalu aktifkan **Allow User Scripts** jika tersedia. Jika sakelar itu belum ada, buka halaman **Ekstensi** dan ikuti petunjuk untuk browser Anda di [panduan Tampermonkey](https://www.tampermonkey.net/faq.php?locale=en&q=Q209).

Sudah memakai Tampermonkey? Langsung lanjut ke langkah berikut.

### 2. Pasang paket HIS

1. Masuk ke GitHub di browser yang sama dengan Tampermonkey. Gunakan akun yang sudah diberi akses ke repositori ini.
2. Buka **Tampermonkey → Dashboard → Utilities**. Pada bagian **URL / Import from URL**, tempel alamat di bawah, lalu klik **Import** dan **Install**. Jika tab **Utilities** belum terlihat, pilih **Beginner** di **Settings → Config Mode**.

   ```text
   https://github.com/gilbertlazarus61/his-rscm-scripts/raw/refs/heads/main/Paket-HIS-RSCM.user.js
   ```

3. Jika Anda masih memakai skrip HIS lama dengan fungsi yang sama, matikan skrip tersebut di dasbor Tampermonkey, lalu muat ulang HIS.

Jika impor gagal meski sudah masuk ke GitHub, coba buka [tautan pemasangan resmi](https://github.com/gilbertlazarus61/his-rscm-scripts/raw/refs/heads/main/Paket-HIS-RSCM.user.js) langsung di tab browser yang sama. Klik **Install** jika Tampermonkey menampilkan layar pemasangan. Jika GitHub menampilkan 404, periksa apakah akun Anda sudah diberi akses. Jika akun sudah bisa membuka repositori tetapi Tampermonkey tetap gagal mengambil skrip, hubungi pengembang. Untuk memasang versi terbaru, gunakan kembali tautan resmi yang sama.

## Cara pakai di HIS

| Menu HIS | Panel atau tombol yang digunakan |
| --- | --- |
| CPOE Lab PK | **Muat template**, **Sync**, **Reset form** |
| Instruksi Farmakologi Ranap | **Muat template**, **Sync**, **X Reset form** |
| Resep Rajal | **Muat template**, **Sync**, **X Reset form** |
| EMR | **SOAP Dokter**, **Laboratorium**, **Radiologi**, **Ambil data koding** |
| Transfusi Darah | **Prefill Transfusi → Terapkan** |

Pilih pasien dan kunjungan yang benar sebelum mulai. Periksa kembali seluruh isian di HIS sebelum menyimpan atau mengirim formulir. Jika proses berhenti di tengah, lihat baris yang sudah terisi sebelum menekan **Muat template** lagi.

### Lab PK

1. Buka **CPOE Lab PK**, isi tahap pertama seperti biasa, lalu lanjut ke tahap pemilihan pemeriksaan.
2. Pada panel Lab PK, pilih template dan klik **Muat template**. Skrip akan membuka tab **New Reguler Laboratorium 2026 [LA]** dan memilih pemeriksaan yang sesuai dengan template.
3. Periksa **Item Dipilih**. Tambah atau hapus pemeriksaan sesuai kebutuhan, lalu klik **Submit** di HIS.

Klik **Sync** jika ingin mengambil daftar template terbaru. **Reset form** menghapus seluruh pilihan pemeriksaan pada formulir aktif, termasuk pilihan yang Anda masukkan sendiri.

### Instruksi Farmakologi Ranap

1. Buka **Instruksi Farmakologi Ranap** dan siapkan formulir obat nonracikan untuk kunjungan yang aktif.
2. Jika daftar template masih kosong, klik **Sync**. Pilih template, klik **Muat template**, lalu tunggu sampai panel menampilkan hasil.
3. Periksa obat, dosis, frekuensi, rute, depo, dan DPJP. Pilih **Approve By** sesuai persetujuan yang benar-benar diberikan. Lengkapi kolom wajib yang masih kosong, tanggapi dialog HIS jika muncul, lalu klik **Kirim** di HIS.

Gunakan **X Reset form** jika ingin mengosongkan baris obat di formulir yang sedang dibuka.

### Resep Rajal

1. Buka **Resep Baru**, lalu klik **Lanjut** sampai kolom **Obat** muncul.
2. Di panel Paket Resep, klik **Sync** jika daftar template masih kosong. Pilih template, lalu klik **Muat template**.
3. Tinjau obat yang ditambahkan atau diperbarui di draf. Periksa jumlah, dosis, aturan pakai, stok, dan catatan resep. Setelah sesuai, klik **Kirim** di HIS.

**X Reset form** menghapus semua item obat dari draf aktif, termasuk obat yang Anda tambahkan secara manual. Gunakan hanya jika isi draf memang hendak dikosongkan.

### EMR dan Quick Find

1. Buka EMR dan pastikan pasien yang tampil sudah benar.
2. Klik **SOAP Dokter** untuk menampilkan catatan dokter. Klik **Laboratorium** atau **Radiologi** untuk menyaring hasil. Klik tombol yang sama sekali lagi untuk membuka rincian hasil.
3. Bila perlu membuat rekap koding, klik **Ambil data koding**. Panel menampilkan identitas pasien, daftar masalah, dan tarif simulasi INA-CBG bila tersedia. Hasil juga disalin ke clipboard jika izin browser mengizinkan. Periksa isinya dan tempel hanya ke tempat yang berwenang menerima data pasien.

### Transfusi Darah

1. Buka **EMR** pasien, lalu klik **Ambil data CPOE Transfusi Darah** jika tombol itu tersedia pada panel EMR Anda.
2. Buka **CPOE → Transfusi Darah** dan pastikan pasien serta kunjungannya sesuai.
3. Tempel hasil salinan ke panel **Prefill Transfusi** di kiri bawah.
4. Klik **Terapkan**.
5. Pastikan semua informasi benar. Lengkapi kolom wajib sesuai data pasien yang sebenarnya.
6. Klik **Lanjut**, lalu isi keperluan transfusi darah di HIS.

Jika panel EMR Anda hanya menampilkan **Ambil data koding**, tombol tersebut menyalin rekap koding. Siapkan data transfusi secara manual dengan format di bawah, lalu lanjutkan dari langkah 2. Gunakan jumlah trombosit absolut dan nama lengkap DPJP sesuai daftar di HIS.

   ```text
   Diagnosis (Naratif):
   [diagnosis pasien]

   Hb: [angka dalam g/dL]
   Trombosit: [jumlah absolut per µL]
   Berat Badan (kg): [angka dalam kg]
   Nama DPJP: [nama sesuai daftar di HIS]
   ```

### Penguncian saat HIS tidak aktif

Jika HIS mengunci sesi, buka kembali dengan akun Anda melalui layar resmi HIS. Hubungi tim TI RSCM jika waktu penguncian mengganggu alur kerja.

## Jika panel tidak muncul

- Pastikan **Paket HIS RSCM** aktif di dasbor Tampermonkey dan browser sudah mengizinkan userscript berjalan. Muat ulang HIS, lalu buka menu yang dituju.
- Jika **Sync** gagal, periksa akses ke Google Sheets sumber dengan akun yang berwenang. Bila panel menampilkan **Impor CSV**, Anda dapat memilih berkas CSV dari tab template yang sesuai. Tombol **Sync** mengambil daftar template dari Sheets. Formulir pasien tetap dikerjakan di HIS.
- Jika meminta bantuan, sebutkan menu yang dibuka dan pesan yang muncul. Tutupi nama, nomor rekam medis, hasil pemeriksaan, serta data pasien lain dari tangkapan layar.

## Dukung pengembang

Dukungan untuk pengembangan paket ini bersifat sukarela. Setelah QRIS BCA aktif, ajakan dukungan akan tampil satu kali di beranda HIS. Pilih **Ya** untuk menampilkan QRIS atau **Tidak** untuk menutup pop-up setelah 4 detik. Anda juga dapat membukanya kembali melalui **Tampermonkey → Dukung pengembang**.

Untuk saran dan masukan, hubungi [WhatsApp Gilbert Lazarus](https://wa.me/628159896965) atau [drgilbertlazarus@gmail.com](mailto:drgilbertlazarus@gmail.com). Bila melaporkan kendala, sertakan nama menu dan pesan yang muncul. Hapus informasi yang dapat mengidentifikasi pasien sebelum mengirim tangkapan layar atau contoh.

## Penggunaan dan tanggung jawab

- Silakan bagikan tautan resmi secara bertanggung jawab kepada rekan yang berwenang menggunakan HIS. Penyebaran tanpa kendali dapat mendorong perubahan pada HIS yang membuat skrip berhenti berfungsi. Gunakan tautan resmi agar rekan mendapat panduan dan versi terbaru.
- Setiap pengguna bertanggung jawab memeriksa dan memastikan seluruh informasi yang dimasukkan benar sebelum melanjutkan, menyimpan, atau mengirim formulir. Skrip membantu pekerjaan administratif. Peran dan penilaian klinis tetap ada pada klinisi. Kreator tidak bertanggung jawab atas kesalahan input yang terjadi selama penggunaan skrip, sejauh diizinkan oleh ketentuan yang berlaku.

## Hak cipta dan izin penggunaan

© 2026 Gilbert Lazarus. Anda boleh memasang dan menggunakan paket ini sesuai [izin penggunaan](LICENSE.md). Bagikan tautan repositori resmi bila ingin mengarahkan rekan ke versi terbaru. Repositori ini privat dan hanya dapat diakses oleh pengguna yang telah diberi akses. Setelah skrip dipasang, salinan kodenya ada di perangkat pengguna.
