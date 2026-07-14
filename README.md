# PeakCut

Asisten editor video otomatis berbasis cloud untuk streamer (Twitch, YouTube, VTuber). PeakCut menganalisis gelombang audio dari rekaman VOD berdurasi panjang, lalu memotong momen-momen heboh (teriakan, tawa, clutch moment) secara otomatis menjadi klip pendek siap bagi.

Seluruh ekosistem AWS (S3 & EC2) disimulasikan secara lokal menggunakan **LocalStack**, sehingga aplikasi dapat berjalan tanpa biaya dan tanpa koneksi ke AWS asli.

## Tech Stack

| Komponen | Teknologi |
|---|---|
| Frontend | Next.js 15 (App Router) + TypeScript + Tailwind CSS |
| Backend API | Next.js API Routes |
| Job Queue | Redis + BullMQ |
| Worker/Compute | Node.js + FFmpeg |
| Cloud Simulation | LocalStack (S3 & EC2) — Student Plan |
| Storage | AWS S3 (via LocalStack) |
| Compute Simulation | AWS EC2 (via LocalStack, mode mock) |
| Container | Docker & Docker Compose |
| Struktur Project | npm workspaces (monorepo) |

## Prasyarat

Pastikan tools berikut sudah terinstal:

- **Docker Desktop** — untuk menjalankan LocalStack & Redis
- **Node.js** (v18+) — runtime Next.js & worker
- **Python** — dibutuhkan untuk install LocalStack CLI
- **AWS CLI v2** — komunikasi ke LocalStack via command line
- **FFmpeg** — analisis audio & pemotongan video
- **Akun LocalStack** — terverifikasi Student Plan (GitHub Student Developer Pack)

### Verifikasi Instalasi

```powershell
docker --version
node --version
python --version
aws --version
ffmpeg -version
localstack --version
```

Semua command di atas harus menampilkan versi tanpa error.

## Cara Menjalankan Aplikasi

### 1. Nyalakan Infrastruktur (LocalStack + Redis)

```powershell
cd infra
docker compose up -d
```

Verifikasi kedua container jalan:

```powershell
docker ps
```

Harus muncul `peakcut-localstack` dan `peakcut-redis` dengan status `Up`.

### 2. Set Kredensial Dummy AWS (Sekali Saja)

```powershell
aws configure set aws_access_key_id test
aws configure set aws_secret_access_key test
aws configure set region ap-southeast-1
```

### 3. Jalankan Backend (Next.js)

Buka terminal baru:

```powershell
cd apps/web
npm run dev
```

Aplikasi berjalan di **http://localhost:3000**.

### 4. Jalankan Worker (Pemroses Video)

Buka terminal baru lagi (biarkan terminal `web` tetap jalan):

```powershell
cd apps/worker
npm run dev
```

Worker akan menampilkan log `Worker PeakCut siap menerima job...` dan siap memproses job dari antrian.

### Ringkasan

3 hal berikut harus jalan bersamaan:

1. `docker compose up -d` — folder `infra`
2. `npm run dev` — folder `apps/web`
3. `npm run dev` — folder `apps/worker`

## Panduan Penggunaan Fitur

### Landing Page (`/`)

Halaman awal berisi navigasi cepat ke 3 fitur utama: Upload, Gallery, dan Dashboard.

### Upload VOD (`/upload`)

Mengunggah rekaman VOD dan memicu proses deteksi & pemotongan klip.

1. Klik area upload untuk memilih file video dari komputer.
2. Klik tombol **Upload** — progress bar menunjukkan proses unggah (file dipecah otomatis jadi bagian 10MB via Multipart Upload).
3. Setelah selesai, video muncul di daftar **Video Terupload** di bawah form.
4. Untuk memproses video jadi klip:
   - Pilih tingkat **Sensitivitas Deteksi** (Low/Medium/High) — makin tinggi, makin banyak klip yang dihasilkan.
   - Klik tombol **Proses Video**.
   - Job otomatis masuk antrian dan diproses worker (bisa dipantau di halaman Dashboard).
5. Untuk menghapus video: klik ikon tempat sampah di kartu video, lalu konfirmasi.

### Clip Gallery (`/gallery`)

Melihat, mengunduh, dan mengelola hasil klip yang sudah diproses.

1. Halaman menampilkan semua klip hasil proses (folder `clips/`), auto-refresh tiap 5 detik.
2. Klik video untuk memutar preview langsung di browser.
3. Klik tombol **Unduh** untuk mendownload klip ke komputer.
4. Klik ikon tempat sampah untuk menghapus klip.

### Dashboard (`/dashboard`)

Memantau kondisi sistem secara keseluruhan.

- **Storage Monitor** — total kapasitas S3 terpakai (kuota simulasi 5GB), dengan breakdown per kategori (Raw VOD, Clips, Lainnya).
- **EC2 Instance Controller** — tombol nyala/mati instance EC2 simulasi:
  - **Nyalakan Instance** — mensimulasikan server pemroses aktif.
  - **Matikan Instance** — mensimulasikan efisiensi biaya cloud.
  - Status ditampilkan sebagai badge berwarna (hijau = running, kuning = pending, abu-abu = mati).
- **Server Health** — muncul saat instance `running`, menampilkan simulasi beban CPU & RAM (naik saat ada job diproses).
- **Job Status Tracker** — daftar job pemrosesan video dengan status real-time:
  - **Queueing** — job menunggu giliran.
  - **Processing** — sedang diproses, disertai progress bar.
  - **Completed** — selesai, menampilkan jumlah klip yang dihasilkan.
  - **Failed** — gagal, disertai pesan error.
  - Auto-refresh tiap 3 detik.

## Alur Kerja Lengkap

```
1. Buka /upload → unggah video VOD
2. Pilih sensitivitas → klik "Proses Video"
3. Buka /dashboard → pantau status job (Queueing → Processing → Completed)
4. Buka /gallery → lihat, tonton, unduh hasil klip
```

## Troubleshooting

| Masalah | Solusi |
|---|---|
| Video tidak bisa diputar / upload gagal | Pastikan `docker compose up -d` sudah dijalankan dan container `peakcut-localstack` berstatus `Up` |
| Job menumpuk di "Queueing" terus | Pastikan terminal worker (`apps/worker`) masih berjalan dan tidak menampilkan error |
| Data (video/bucket) hilang setelah restart laptop | Jalankan ulang `docker compose up -d` di folder `infra` — data tersimpan berkat `PERSISTENCE=1`, asal container tidak dihapus manual |
| EC2 status tidak berubah setelah diklik | Refresh halaman; jika masih bermasalah, cek log terminal `npm run dev` di `apps/web` |

## Struktur Project

```
peakcut/
├── apps/
│   ├── web/       # Next.js (frontend + API routes)
│   └── worker/    # Worker BullMQ + FFmpeg processing
├── infra/
│   ├── docker-compose.yml
│   └── .env
└── package.json
```