<div align="center">

# Core HRIS

**Sistem manajemen SDM untuk jadwal shift multi-zona waktu, absensi, dan pengajuan cuti.**

[![CI](https://github.com/DANAR-sft/core-hris/actions/workflows/ci.yml/badge.svg)](https://github.com/DANAR-sft/core-hris/actions/workflows/ci.yml)
[![.NET](https://img.shields.io/badge/.NET-11-512BD4?logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

[Live Demo](https://core-hris-chi.vercel.app/ess/leaves) · [Laporkan Bug](https://github.com/DANAR-sft/core-hris/issues)

</div>

---

## Tentang Proyek

Core HRIS fokus pada tiga kebutuhan operasional harian HR: **penjadwalan shift**, **absensi**, dan **pengajuan cuti**. Penekanan proyek ada pada aturan bisnis yang rawan bug, bukan sekadar CRUD:

- **Multi-zona waktu (WIB, WITA, WIT):** waktu kejadian disimpan sebagai UTC dan dirender sesuai zona cabang.
- **Shift lintas tengah malam:** bentrok jadwal dideteksi dari interval UTC, bukan dari tanggal.
- **Kuota cuti anti-bocor:** dijaga tiga lapis (validasi saldo pending, transaksi dengan optimistic lock `xmin`, dan CHECK constraint database).
- **Hak akses terpisah:** Portal Karyawan (ESS) dan dasbor Admin HR dikunci di level endpoint API.

## Fitur

**Portal Karyawan (`/ess`)**
- Kalender shift, Clock-In/Out dengan status otomatis (tepat waktu, terlambat, pulang cepat), dan riwayat absensi
- Pengajuan cuti dengan validasi real-time, ringkasan kuota per tahun, dan pembatalan pengajuan

**Dasbor Admin HR (`/admin`)**
- Monitor absensi lintas cabang dengan filter dan KPI
- Penjadwalan shift dengan deteksi bentrok dan pembuatan template shift
- Approval cuti dengan pemotongan saldo transaksional


## Tech Stack

| Lapisan | Teknologi |
| --- | --- |
| Backend | ASP.NET Core Web API (.NET 11), EF Core 11, Npgsql, JWT Bearer, BCrypt, Scalar OpenAPI |
| Frontend | React 19, TypeScript 6, Vite 8, Tailwind CSS 4, React Hook Form, Zod 4, Axios, date-fns |
| Database | PostgreSQL (Neon) |
| Testing | xUnit, EF Core InMemory |
| CI/CD dan Hosting | GitHub Actions, Docker, Render, Vercel |

## Struktur Proyek

```text
core-hris/
├── .github/workflows/ci.yml   # CI: dotnet test + npm build
├── backend/
│   ├── Dockerfile
│   ├── CoreHris.API/          # Controllers, Services, Domain, Data, DTOs
│   └── CoreHris.UnitTests/    # Test xUnit
└── frontend/                  # React SPA (ESS dan Admin HR)
```

## Memulai (Lokal)

**Prasyarat:** [.NET 11 SDK](https://dotnet.microsoft.com/download), [Node.js](https://nodejs.org/), dan PostgreSQL.

```bash
git clone https://github.com/DANAR-sft/core-hris.git
cd core-hris
```

**Backend** — buat `backend/CoreHris.API/appsettings.Development.json`:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=core_hris;Username=postgres;Password=your_password"
  },
  "Jwt": { "Key": "secret-acak-minimal-32-karakter", "Issuer": "CoreHris.API", "Audience": "CoreHris.Web" },
  "Cors": { "AllowedOrigins": [ "http://localhost:5173" ] }
}
```

```bash
cd backend/CoreHris.API
dotnet run
```

Migrasi dan seeding data awal berjalan otomatis. Dokumentasi API tersedia di `/scalar/v1`.

**Frontend** — buat `frontend/.env.local` dengan `VITE_API_BASE_URL=<alamat backend>`, lalu:

```bash
cd frontend
npm install
npm run dev
```

**Menjalankan test:**

```bash
dotnet test backend/CoreHris.UnitTests/CoreHris.UnitTests.csproj
```

## Deployment

| Komponen | Platform |
| --- | --- |
| Database | [Neon](https://neon.tech/) (gunakan direct host tanpa `-pooler`) |
| Backend | [Render](https://render.com/) (Docker, deploy setelah CI lolos) |
| Frontend | [Vercel](https://vercel.com/) (`vercel.json` untuk SPA rewrite) |

Variabel produksi: `ConnectionStrings__DefaultConnection`, `Jwt__Key`, `Jwt__Issuer`, `Jwt__Audience`, `Cors__AllowedOrigins__0` (Render) dan `VITE_API_BASE_URL` (Vercel).

> Paket gratis Render akan *sleep* saat idle, sehingga request pertama butuh sekitar 30 sampai 60 detik.

## Akun Demo

| Role | Email | Password |
| --- | --- | --- |
| Admin HR | `hr.admin@corehris.local` | `Admin123!` |
| Karyawan (WIB) | `budi.santoso@corehris.local` | `Employee123!` |
| Karyawan (WITA) | `siti.rahma@corehris.local` | `Employee123!` |


## Kontak

**Mohammad Danar Tri Setio Suntoro** · [GitHub](https://github.com/DANAR-sft) · [Portfolio](https://dnr-portofolio-web.netlify.app) · [mdanartss@gmail.com](mailto:mdanartss@gmail.com)
