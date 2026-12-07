/**
 * Seed data for a property-developer tenant (PT Griya Asri Properti — fictional).
 * Same People / Project / Business modules as the consulting tenant, filled with
 * housing-development data: clusters as projects, RAB as budgets, construction costs
 * as expenses. Consulting-only collections (clients, contracts, invoices…) stay empty.
 */
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { TODAY } from '../format'
import { TENANT_GRIYA as T } from '../tenants'
import type {
  Approval,
  AuditLog,
  Budget,
  ChangeRequest,
  Competency,
  CostCategory,
  Department,
  Employee,
  EmployeeCompetency,
  Evaluation,
  EvaluationPeriod,
  Expense,
  KpiDefinition,
  Milestone,
  Objective,
  Phase,
  Position,
  PositionKpi,
  Project,
  ProjectMember,
  RiskIssue,
  Task,
  Training,
  WorkspaceSettings,
  WorkspaceUser,
} from '../types'

const d = (date: Date) => format(date, 'yyyy-MM-dd')

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = rng(20261207)

/* ───────────────────────── Organization ───────────────────────── */

export const departments: Department[] = [
  { id: 'g-d1', tenantId: T, name: 'Direksi', code: 'DIR', headId: 'g-e1', function: 'Strategi perusahaan, akuisisi lahan, persetujuan anggaran & proyek' },
  { id: 'g-d2', tenantId: T, name: 'Teknik & Konstruksi', code: 'TEK', parentId: 'g-d1', headId: 'g-e2', function: 'Perencanaan, RAB, pelaksanaan konstruksi, mutu & K3 lapangan' },
  { id: 'g-d3', tenantId: T, name: 'Marketing & Penjualan', code: 'MKT', parentId: 'g-d1', headId: 'g-e6', function: 'Promosi, penjualan unit, booking, hubungan konsumen' },
  { id: 'g-d4', tenantId: T, name: 'Legal & Perizinan', code: 'LGL', parentId: 'g-d1', headId: 'g-e15', function: 'PBG, site plan, sertifikat, PPJB & dokumen legal' },
  { id: 'g-d5', tenantId: T, name: 'Keuangan & Akuntansi', code: 'FIN', parentId: 'g-d1', headId: 'g-e4', function: 'Anggaran, pengeluaran proyek, laporan keuangan' },
  { id: 'g-d6', tenantId: T, name: 'HR & General Affairs', code: 'HRGA', parentId: 'g-d1', headId: 'g-e3', function: 'Administrasi karyawan, KPI & evaluasi, pelatihan' },
  { id: 'g-d7', tenantId: T, name: 'Estate Management & After Sales', code: 'AFS', parentId: 'g-d3', headId: 'g-e18', function: 'Serah terima unit, garansi & komplain konsumen' },
]

export const competencies: Competency[] = [
  ['g-cp1', 'Manajemen Konstruksi', 'Managerial', 'Perencanaan jadwal, kurva-S, koordinasi mandor & subkon'],
  ['g-cp2', 'Estimasi Biaya & RAB', 'Technical', 'Analisa harga satuan, volume pekerjaan, RAB per tipe unit'],
  ['g-cp3', 'Pengawasan Mutu Bangunan', 'Technical', 'Quality control struktur, arsitektur dan MEP'],
  ['g-cp4', 'K3 Konstruksi', 'Technical', 'Keselamatan & kesehatan kerja di lokasi proyek'],
  ['g-cp5', 'Gambar Teknik & Desain', 'Technical', 'Gambar kerja, shop drawing, desain tipe rumah'],
  ['g-cp6', 'Perizinan Properti', 'Technical', 'PBG, site plan, pemecahan sertifikat, PSU'],
  ['g-cp7', 'Penjualan & Negosiasi', 'Technical', 'Prospecting, presentasi produk, closing'],
  ['g-cp8', 'Pelayanan Pelanggan', 'Behavioral', 'Komunikasi dengan konsumen, penanganan komplain'],
  ['g-cp9', 'Kepemimpinan', 'Behavioral', 'Mengarahkan tim, pengambilan keputusan'],
  ['g-cp10', 'Kerja Sama Tim', 'Behavioral', 'Kolaborasi lintas divisi'],
  ['g-cp11', 'Analisis Keuangan', 'Managerial', 'Cash flow proyek, kontrol biaya'],
].map(([id, name, category, description]) => ({ id, tenantId: T, name, category: category as Competency['category'], description }))

type PosSeed = [string, string, string, Position['level'], string | undefined, string, string[], string[], string[]]
const posSeeds: PosSeed[] = [
  ['g-pos-dir', 'Direktur Utama', 'g-d1', 'Executive', undefined, 'Memimpin pengembangan kawasan agar tepat waktu, sesuai anggaran dan menguntungkan', ['Menetapkan target penjualan & serah terima', 'Menyetujui RAB dan perubahan proyek', 'Memutuskan akuisisi lahan baru'], ['Persetujuan akhir anggaran, pengeluaran besar dan change request'], ['g-cp9', 'g-cp11', 'g-cp1']],
  ['g-pos-head-tek', 'Kepala Divisi Teknik', 'g-d2', 'Manager', 'g-pos-dir', 'Memastikan seluruh pembangunan sesuai jadwal, mutu dan RAB', ['Mengawasi seluruh proyek cluster', 'Meninjau alokasi site manager & pengawas', 'Membina project manager'], ['Menyetujui penugasan tim teknik'], ['g-cp1', 'g-cp3', 'g-cp9']],
  ['g-pos-pm', 'Project Manager', 'g-d2', 'Lead', 'g-pos-head-tek', 'Menyelesaikan proyek cluster tepat waktu dan sesuai anggaran', ['Menyusun jadwal & kurva-S', 'Mengendalikan biaya terhadap RAB', 'Melaporkan progres & risiko'], ['Menyetujui pengeluaran ≤ batas kewenangan', 'Mengajukan revisi RAB'], ['g-cp1', 'g-cp2', 'g-cp11']],
  ['g-pos-sm', 'Site Manager', 'g-d2', 'Lead', 'g-pos-head-tek', 'Memimpin pelaksanaan pekerjaan di lapangan', ['Koordinasi mandor & subkontraktor', 'Memastikan mutu & K3 lapangan', 'Laporan harian proyek'], ['Menghentikan pekerjaan yang tidak sesuai K3'], ['g-cp1', 'g-cp3', 'g-cp4']],
  ['g-pos-spv', 'Pengawas Lapangan', 'g-d2', 'Staff', 'g-pos-sm', 'Mengawasi pekerjaan konstruksi per blok', ['Checklist mutu per unit', 'Opname progres mingguan', 'Laporan temuan QC'], [], ['g-cp3', 'g-cp4']],
  ['g-pos-qs', 'Quantity Surveyor', 'g-d2', 'Senior', 'g-pos-head-tek', 'Menyusun dan mengontrol RAB proyek', ['Menghitung volume & harga satuan', 'Opname progres untuk termin mandor', 'Analisa deviasi biaya'], [], ['g-cp2', 'g-cp11']],
  ['g-pos-arch', 'Arsitek / Drafter', 'g-d2', 'Staff', 'g-pos-head-tek', 'Menyiapkan desain dan gambar kerja', ['Desain tipe rumah & ruko', 'Gambar kerja & revisi', 'Dukungan dokumen perizinan'], [], ['g-cp5', 'g-cp6']],
  ['g-pos-mkt-mgr', 'Manajer Marketing & Penjualan', 'g-d3', 'Manager', 'g-pos-dir', 'Mencapai target penjualan unit', ['Strategi promosi & pricing', 'Mengelola tim marketing', 'Pipeline booking hingga akad'], ['Menyetujui diskon dalam batas kebijakan'], ['g-cp7', 'g-cp8', 'g-cp9']],
  ['g-pos-mkt', 'Marketing Executive', 'g-d3', 'Staff', 'g-pos-mkt-mgr', 'Menjual unit dan melayani calon pembeli', ['Follow-up leads', 'Presentasi & site visit', 'Proses booking & berkas KPR'], [], ['g-cp7', 'g-cp8']],
  ['g-pos-legal', 'Kepala Legal & Perizinan', 'g-d4', 'Manager', 'g-pos-dir', 'Memastikan seluruh izin & dokumen legal terbit tepat waktu', ['Pengurusan PBG & site plan', 'Pemecahan sertifikat', 'PPJB & akta jual beli'], [], ['g-cp6']],
  ['g-pos-fin', 'Manajer Keuangan', 'g-d5', 'Manager', 'g-pos-dir', 'Menjaga kesehatan keuangan dan kontrol biaya proyek', ['Review RAB & pengeluaran', 'Laporan keuangan bulanan', 'Cash flow proyek'], ['Persetujuan keuangan atas anggaran & pengeluaran'], ['g-cp11', 'g-cp9']],
  ['g-pos-fin-staff', 'Staf Keuangan', 'g-d5', 'Staff', 'g-pos-fin', 'Pencatatan transaksi yang akurat', ['Mencatat pengeluaran & pembayaran', 'Verifikasi bukti transaksi'], [], ['g-cp11']],
  ['g-pos-hr', 'HR & GA Manager', 'g-d6', 'Manager', 'g-pos-dir', 'Membangun organisasi yang akuntabel dan berkinerja', ['Mengelola KPI & siklus evaluasi', 'Rekrutmen & pelatihan'], ['Membuka/menutup periode evaluasi'], ['g-cp9', 'g-cp10']],
  ['g-pos-it', 'Admin Sistem & IT', 'g-d6', 'Staff', 'g-pos-hr', 'Mengelola sistem dan pengguna ConsultingOS', ['Mengelola user & role', 'Konfigurasi workspace'], ['Administrasi workspace'], ['g-cp10']],
  ['g-pos-afs', 'Koordinator After Sales', 'g-d7', 'Lead', 'g-pos-mkt-mgr', 'Memastikan serah terima & purna jual memuaskan konsumen', ['Jadwal serah terima kunci', 'Menangani komplain & garansi'], [], ['g-cp8', 'g-cp3']],
]
export const positions: Position[] = posSeeds.map(([id, title, dep, level, reportsToId, purpose, responsibilities, authorities, competencyIds]) => ({
  id, tenantId: T, title, departmentId: dep, level, reportsToId, purpose, responsibilities, authorities, competencyIds,
  relations: reportsToId ? 'Internal: divisi terkait, project manager. Eksternal: mandor, supplier, konsumen (sesuai kebutuhan)' : 'Pemegang saham, bank, pemerintah daerah',
}))

type EmpSeed = [string, string, string, string, string | undefined, number, string, Employee['employmentType']?]
const empSeeds: EmpSeed[] = [
  ['g-e1', 'Hendro Wibisono', 'g-d1', 'g-pos-dir', undefined, 650_000, '2016-02-01'],
  ['g-e2', 'Gilang Ramadhan', 'g-d2', 'g-pos-head-tek', 'g-e1', 380_000, '2017-05-15'],
  ['g-e3', 'Ratih Permatasari', 'g-d6', 'g-pos-hr', 'g-e1', 210_000, '2019-03-04'],
  ['g-e4', 'Melati Sukma', 'g-d5', 'g-pos-fin', 'g-e1', 230_000, '2018-08-01'],
  ['g-e5', 'Arief Kurniawan', 'g-d2', 'g-pos-pm', 'g-e2', 260_000, '2019-01-07'],
  ['g-e6', 'Yoga Pratama', 'g-d3', 'g-pos-mkt-mgr', 'g-e1', 240_000, '2020-02-03'],
  ['g-e7', 'Dian Puspitasari', 'g-d2', 'g-pos-pm', 'g-e2', 250_000, '2020-06-15'],
  ['g-e8', 'Hari Susanto', 'g-d2', 'g-pos-sm', 'g-e2', 190_000, '2018-11-12'],
  ['g-e9', 'Wahyu Nugraha', 'g-d2', 'g-pos-sm', 'g-e2', 185_000, '2021-04-05'],
  ['g-e10', 'Rendi Saputra', 'g-d2', 'g-pos-spv', 'g-e8', 110_000, '2022-07-01'],
  ['g-e11', 'Adi Firmansyah', 'g-d2', 'g-pos-spv', 'g-e9', 105_000, '2023-01-16'],
  ['g-e12', 'Nurul Hidayah', 'g-d2', 'g-pos-qs', 'g-e2', 170_000, '2020-10-01'],
  ['g-e13', 'Fikri Maulana', 'g-d2', 'g-pos-arch', 'g-e2', 140_000, '2022-02-14'],
  ['g-e14', 'Ayu Lestari', 'g-d5', 'g-pos-fin-staff', 'g-e4', 95_000, '2021-09-01'],
  ['g-e15', 'Sekar Ayuningtyas', 'g-d4', 'g-pos-legal', 'g-e1', 200_000, '2019-05-20'],
  ['g-e16', 'Bima Prakoso', 'g-d3', 'g-pos-mkt', 'g-e6', 90_000, '2023-03-01'],
  ['g-e17', 'Sinta Larasati', 'g-d6', 'g-pos-it', 'g-e3', 100_000, '2023-08-07'],
  ['g-e18', 'Lukman Hakim', 'g-d7', 'g-pos-afs', 'g-e6', 120_000, '2021-11-01'],
  ['g-e19', 'Putra Wijaya', 'g-d3', 'g-pos-mkt', 'g-e6', 85_000, '2025-06-02', 'Contract'],
]
export const employees: Employee[] = empSeeds.map(([id, name, dep, pos, mgr, rate, join, type], i) => ({
  id, tenantId: T, employeeNo: `GAP-${String(i + 1).padStart(3, '0')}`, name,
  email: `${name.split(' ')[0].toLowerCase()}@griya-asri.co.id`,
  phone: `+62 813 ${4100 + i * 97}-${2200 + i * 43}`,
  departmentId: dep, positionId: pos, managerId: mgr, joinDate: join,
  employmentType: type ?? 'Permanent', status: 'Active', hourlyCostRate: rate,
}))

export const employeeCompetencies: EmployeeCompetency[] = employees.flatMap((e) => {
  const pos = positions.find((p) => p.id === e.positionId)!
  return pos.competencyIds.map((cid, j) => {
    const target = pos.level === 'Junior' ? 2 : pos.level === 'Staff' ? 3 : 4
    const level = Math.max(1, Math.min(5, target + Math.round(rand() * 2 - 1.2)))
    return { id: `g-ec-${e.id}-${j}`, tenantId: T, employeeId: e.id, competencyId: cid, level, target, assessedAt: '2026-08-20' }
  })
})

/* ───────────────────────── KPI ───────────────────────── */

type KpiSeed = [string, string, KpiDefinition['category'], KpiDefinition['unit'], KpiDefinition['direction'], KpiDefinition['source'], string]
const kpiSeeds: KpiSeed[] = [
  ['g-k1', 'Progres Fisik vs Jadwal', 'Project', '%', 'Higher is better', 'Project', 'Realisasi progres fisik ÷ rencana kurva-S'],
  ['g-k2', 'Deviasi Biaya terhadap RAB', 'Business', '%', 'Lower is better', 'Finance', '|Biaya aktual − RAB| ÷ RAB pada progres yang sama'],
  ['g-k3', 'Ketepatan Serah Terima Unit', 'Project', '%', 'Higher is better', 'Project', 'Unit BAST tepat tanggal janji ÷ unit jatuh tempo'],
  ['g-k4', 'Temuan QC per Unit', 'Project', 'Count', 'Lower is better', 'Project', 'Rata-rata defect saat quality check sebelum serah terima'],
  ['g-k5', 'Kepatuhan K3 Lapangan', 'Project', '%', 'Higher is better', 'Manual', 'Skor audit K3 mingguan di lokasi proyek'],
  ['g-k6', 'Unit Terjual', 'Business', 'Count', 'Higher is better', 'Manual', 'Unit dengan PPJB / akad dalam periode'],
  ['g-k7', 'Nilai Penjualan', 'Business', 'IDR', 'Higher is better', 'Finance', 'Total nilai unit terjual dalam periode'],
  ['g-k8', 'Konversi Leads ke Booking', 'Business', '%', 'Higher is better', 'Manual', 'Booking ÷ leads yang di-follow-up'],
  ['g-k9', 'Komplain Selesai ≤ 14 Hari', 'Project', '%', 'Higher is better', 'Manual', 'Komplain purna jual yang selesai dalam 14 hari'],
  ['g-k10', 'Izin Terbit Tepat Waktu', 'Project', '%', 'Higher is better', 'Manual', 'PBG / site plan / pemecahan sertifikat sesuai target'],
  ['g-k11', 'Ketepatan Laporan Keuangan', 'Business', 'Days', 'Lower is better', 'Manual', 'Hari kerja setelah tutup buku bulanan'],
  ['g-k12', 'Penyelesaian Evaluasi KPI', 'People', '%', 'Higher is better', 'Manual', 'Evaluasi selesai sesuai jadwal'],
  ['g-k13', 'Jam Pelatihan', 'People', 'Hours', 'Higher is better', 'Manual', 'Jam pelatihan yang diselesaikan'],
  ['g-k14', 'Kerja Sama & Disiplin', 'Behavioral', 'Score', 'Higher is better', 'Manual', 'Penilaian atasan (1–5)'],
  ['g-k15', 'Akurasi Estimasi RAB', 'Project', '%', 'Higher is better', 'Project', 'Item RAB dengan selisih realisasi ≤ 5%'],
]
export const kpiDefinitions: KpiDefinition[] = kpiSeeds.map(([id, name, category, unit, direction, source, description]) => ({ id, tenantId: T, name, category, unit, direction, source, description }))

const posKpiMap: Record<string, [string, number, number][]> = {
  'g-pos-dir': [['g-k7', 40, 12_000_000_000], ['g-k2', 30, 5], ['g-k3', 30, 95]],
  'g-pos-head-tek': [['g-k1', 30, 95], ['g-k2', 30, 5], ['g-k3', 20, 95], ['g-k5', 20, 95]],
  'g-pos-pm': [['g-k1', 30, 95], ['g-k2', 25, 5], ['g-k3', 20, 95], ['g-k4', 15, 3], ['g-k14', 10, 4]],
  'g-pos-sm': [['g-k1', 30, 95], ['g-k4', 25, 3], ['g-k5', 25, 95], ['g-k14', 20, 4]],
  'g-pos-spv': [['g-k1', 30, 95], ['g-k4', 30, 3], ['g-k5', 25, 95], ['g-k14', 15, 4]],
  'g-pos-qs': [['g-k15', 40, 95], ['g-k2', 40, 5], ['g-k14', 20, 4]],
  'g-pos-arch': [['g-k1', 20, 95], ['g-k10', 30, 90], ['g-k13', 20, 8], ['g-k14', 30, 4]],
  'g-pos-mkt-mgr': [['g-k6', 30, 15], ['g-k7', 40, 12_000_000_000], ['g-k8', 30, 25]],
  'g-pos-mkt': [['g-k6', 40, 5], ['g-k8', 40, 20], ['g-k14', 20, 4]],
  'g-pos-legal': [['g-k10', 60, 90], ['g-k13', 20, 8], ['g-k14', 20, 4]],
  'g-pos-fin': [['g-k11', 40, 5], ['g-k2', 30, 5], ['g-k14', 30, 4]],
  'g-pos-fin-staff': [['g-k11', 50, 5], ['g-k13', 20, 8], ['g-k14', 30, 4]],
  'g-pos-hr': [['g-k12', 40, 100], ['g-k13', 30, 16], ['g-k14', 30, 4]],
  'g-pos-it': [['g-k13', 50, 8], ['g-k14', 50, 4]],
  'g-pos-afs': [['g-k9', 60, 90], ['g-k14', 40, 4]],
}
export const positionKpis: PositionKpi[] = Object.entries(posKpiMap).flatMap(([positionId, list]) =>
  list.map(([kpiId, weight, target], i) => ({ id: `g-pk-${positionId}-${i}`, tenantId: T, positionId, kpiId, weight, target })),
)

export const evaluationPeriods: EvaluationPeriod[] = [
  { id: 'g-ep-sep', tenantId: T, name: 'September 2026', startDate: '2026-09-01', endDate: '2026-09-30', status: 'Published' },
  { id: 'g-ep-oct', tenantId: T, name: 'October 2026', startDate: '2026-10-01', endDate: '2026-10-31', status: 'Published' },
  { id: 'g-ep-nov', tenantId: T, name: 'November 2026', startDate: '2026-11-01', endDate: '2026-11-30', status: 'Open' },
]

/* ───────────────────────── Projects (cluster / tahap pembangunan) ───────────────────────── */

type ProjSeed = [string, string, string, string, string, number | undefined, string, string, string, Project['status'], number, Project['priority'], number, string]
const projSeeds: ProjSeed[] = [
  ['g-p1', 'GAP-AKS-01', 'Cluster Akasia — Tahap 1', 'Landed Housing', 'Cikarang Selatan, Bekasi', 120, 'g-e5', '2025-11-01', '2027-02-28', 'In Progress', 64, 'High', 6, '120 unit rumah tapak tipe 36/72 dan 45/90 di blok A–D, termasuk jalan lingkungan cluster.'],
  ['g-p2', 'GAP-BGV-02', 'Cluster Bougenville — Tahap 2', 'Landed Housing', 'Cikarang Selatan, Bekasi', 96, 'g-e7', '2026-04-01', '2027-08-31', 'In Progress', 28, 'High', 5, '96 unit rumah tapak tipe 45/105 di blok E–G.'],
  ['g-p3', 'GAP-RKO-01', 'Ruko Griya Boulevard', 'Shophouse (Ruko)', 'Jalan utama kawasan, Cikarang', 24, 'g-e5', '2026-10-01', '2027-09-30', 'Planning', 6, 'Medium', 3, '24 unit ruko 3 lantai di koridor boulevard.'],
  ['g-p4', 'GAP-INF-01', 'Infrastruktur & Fasum Kawasan', 'Infrastructure & Public Facilities', 'Kawasan Griya Asri, Cikarang', undefined, 'g-e7', '2025-09-01', '2027-03-31', 'In Progress', 58, 'Medium', 5, 'Jalan utama 1,2 km, saluran drainase, taman, masjid dan gerbang kawasan (PSU).'],
  ['g-p5', 'GAP-CMP-00', 'Cluster Cempaka — Tahap Perdana', 'Landed Housing', 'Cikarang Selatan, Bekasi', 64, 'g-e5', '2024-08-01', '2026-06-30', 'Completed', 100, 'Low', 7, '64 unit rumah tapak tipe 36/72. Seluruh unit sudah serah terima; administrasi proyek belum ditutup.'],
  ['g-p6', 'GAP-DHL-03', 'Cluster Dahlia — Tahap 3', 'Land Development', 'Cikarang Selatan, Bekasi', 110, 'g-e7', '2027-02-01', '2028-06-30', 'Proposed', 0, 'Medium', 1, 'Rencana 110 unit di lahan 4,2 ha; tahap akuisisi lahan.'],
]
export const projects: Project[] = projSeeds.map(([id, code, name, category, location, units, pmId, startDate, endDate, status, progress, priority, lifecycleStage, scope]) => ({
  id, tenantId: T, code, name, clientId: '', category, location, units, pmId, sponsorId: 'g-e2', startDate, endDate, status, progress, priority, lifecycleStage, scope,
}))

export const phases: Phase[] = []
export const milestones: Milestone[] = []
export const tasks: Task[] = []

const HOUSING: [string, string][] = [['Perizinan & Perencanaan', 'PBG & site plan terbit'], ['Pematangan Lahan', 'Cut & fill dan pemadatan selesai'], ['Konstruksi Unit', 'Struktur & atap seluruh unit selesai'], ['Finishing & Serah Terima', 'BAST seluruh unit ke konsumen']]
const PHASE_NAMES: Record<string, [string, string][]> = {
  'g-p1': HOUSING,
  'g-p2': HOUSING,
  'g-p3': [['Perizinan & Desain', 'PBG ruko terbit'], ['Pondasi & Struktur', 'Struktur lantai 3 selesai'], ['Arsitektur & MEP', 'Finishing & MEP selesai'], ['Serah Terima', 'BAST seluruh ruko']],
  'g-p4': [['Desain & Perizinan', 'Desain jalan & drainase disetujui'], ['Jalan Utama & Drainase', 'Jalan utama 1,2 km selesai'], ['Fasum: Taman & Masjid', 'Taman & masjid selesai'], ['Serah Terima PSU', 'Serah terima PSU ke Pemda']],
  'g-p5': HOUSING,
  'g-p6': [['Akuisisi Lahan', 'Pelunasan lahan 4,2 ha'], ['Perizinan', 'Site plan disetujui'], ['Pematangan Lahan', 'Lahan siap bangun'], ['Konstruksi & Serah Terima', 'BAST seluruh unit']],
}
const TASK_TEMPLATES: Record<string, string[][]> = {
  'g-p1': [
    ['Pengajuan PBG ke DPMPTSP', 'Finalisasi site plan', 'Penyusunan RAB & kurva-S'],
    ['Land clearing blok A–D', 'Cut & fill dan pemadatan', 'Uji sondir tanah'],
    ['Pondasi blok A–D', 'Struktur kolom & ring balok', 'Pemasangan rangka atap baja ringan', 'Pemasangan dinding bata ringan', 'Instalasi listrik & air bersih'],
    ['Finishing cat & keramik', 'Quality check internal per unit', 'Perbaikan temuan QC', 'Serah terima kunci ke konsumen (BAST)'],
  ],
  'g-p2': [
    ['Pengajuan PBG blok E–G', 'Penyusunan RAB tipe 45/105'],
    ['Land clearing blok E–G', 'Cut & fill dan pemadatan'],
    ['Pondasi blok E', 'Pondasi blok F', 'Struktur blok E', 'Rangka atap blok E'],
    ['Finishing blok E', 'Quality check & BAST blok E'],
  ],
  'g-p4': [
    ['Desain geometrik jalan', 'Perhitungan drainase'],
    ['Lapis pondasi jalan', 'Pengaspalan jalan utama', 'Saluran drainase U-ditch'],
    ['Pembangunan taman', 'Pembangunan masjid'],
    ['Berkas serah terima PSU'],
  ],
}
const assigneesByProject: Record<string, string[]> = {
  'g-p1': ['g-e8', 'g-e10', 'g-e12', 'g-e13'],
  'g-p2': ['g-e9', 'g-e11', 'g-e12'],
  'g-p3': ['g-e13', 'g-e15', 'g-e12'],
  'g-p4': ['g-e9', 'g-e11'],
  'g-p5': ['g-e8', 'g-e10'],
  'g-p6': ['g-e15', 'g-e13'],
}

for (const p of projects) {
  const start = parseISO(p.startDate)
  const total = differenceInCalendarDays(parseISO(p.endDate), start)
  PHASE_NAMES[p.id].forEach(([phaseName, msName], i) => {
    const ps = addDays(start, Math.round((total * i) / 4))
    const pe = addDays(start, Math.round((total * (i + 1)) / 4))
    const phaseId = `g-ph-${p.id}-${i + 1}`
    phases.push({ id: phaseId, tenantId: T, projectId: p.id, name: phaseName, order: i + 1, startDate: d(ps), endDate: d(pe) })
    const due = d(pe)
    let status: Milestone['status'] = 'Not Started'
    if (p.progress >= ((i + 1) / 4) * 100) status = 'Completed'
    else if (p.progress > (i / 4) * 100) status = due < TODAY ? 'Delayed' : 'In Progress'
    else if (due < TODAY && p.status !== 'Proposed') status = 'Delayed'
    const msId = `g-m-${p.id}-${i + 1}`
    milestones.push({ id: msId, tenantId: T, projectId: p.id, phaseId, name: msName, dueDate: due, status, billable: false })
    const titles = TASK_TEMPLATES[p.id]?.[i] ?? [`${phaseName} — persiapan`, `${phaseName} — pelaksanaan`, `${phaseName} — pemeriksaan`]
    const people = assigneesByProject[p.id]
    titles.forEach((title, j) => {
      const tid = `g-tk-${p.id}-${i + 1}-${j + 1}`
      const tDue = d(addDays(ps, Math.round(((j + 1) * differenceInCalendarDays(pe, ps)) / titles.length)))
      const taskStatus: Task['status'] =
        status === 'Completed' ? 'Done' : status === 'Not Started' ? 'To Do' : j < Math.floor(titles.length / 2) ? 'Done' : j === Math.floor(titles.length / 2) ? 'In Progress' : tDue < TODAY ? 'In Review' : 'To Do'
      tasks.push({ id: tid, tenantId: T, projectId: p.id, milestoneId: msId, title, assigneeId: people[(i + j) % people.length], status: taskStatus, priority: j === 0 ? 'High' : 'Medium', dueDate: tDue, estimateHours: 40 })
      if (p.id === 'g-p1' && title === 'Quality check internal per unit') {
        ;['Checklist QC blok A', 'Checklist QC blok B', 'Rekap temuan & PIC perbaikan'].forEach((st, k) => {
          tasks.push({ id: `${tid}-s${k + 1}`, tenantId: T, projectId: p.id, milestoneId: msId, parentId: tid, title: st, assigneeId: people[(k + 1) % people.length], status: k === 0 ? 'Done' : 'To Do', priority: 'Medium', dueDate: tDue, estimateHours: 16 })
        })
      }
    })
  })
}

type MemSeed = [string, string, ProjectMember['role'], number, string?, string?]
const memberSeeds: MemSeed[] = [
  ['g-p1', 'g-e2', 'Project Sponsor', 0], ['g-p1', 'g-e5', 'Project Manager', 40], ['g-p1', 'g-e8', 'Site Manager', 60], ['g-p1', 'g-e10', 'Site Supervisor', 80], ['g-p1', 'g-e12', 'Quantity Surveyor', 30], ['g-p1', 'g-e13', 'Architect / Drafter', 20],
  ['g-p2', 'g-e2', 'Project Sponsor', 0], ['g-p2', 'g-e7', 'Project Manager', 50], ['g-p2', 'g-e9', 'Site Manager', 60], ['g-p2', 'g-e11', 'Site Supervisor', 70], ['g-p2', 'g-e12', 'Quantity Surveyor', 40],
  ['g-p3', 'g-e2', 'Project Sponsor', 0], ['g-p3', 'g-e5', 'Project Manager', 30], ['g-p3', 'g-e13', 'Architect / Drafter', 50], ['g-p3', 'g-e15', 'Permit Officer', 60], ['g-p3', 'g-e12', 'Quantity Surveyor', 20],
  ['g-p4', 'g-e2', 'Project Sponsor', 0], ['g-p4', 'g-e7', 'Project Manager', 30], ['g-p4', 'g-e9', 'Site Manager', 30], ['g-p4', 'g-e11', 'Site Supervisor', 30],
  ['g-p5', 'g-e2', 'Project Sponsor', 0], ['g-p5', 'g-e5', 'Project Manager', 10], ['g-p5', 'g-e8', 'Site Manager', 30], ['g-p5', 'g-e10', 'Site Supervisor', 20],
  ['g-p6', 'g-e7', 'Project Manager', 10], ['g-p6', 'g-e15', 'Permit Officer', 30],
]
export const projectMembers: ProjectMember[] = memberSeeds.map(([projectId, employeeId, role, allocation, s, e], i) => {
  const p = projects.find((x) => x.id === projectId)!
  return { id: `g-pm${i + 1}`, tenantId: T, projectId, employeeId, role, allocation, startDate: s ?? p.startDate, endDate: e ?? p.endDate }
})

export const risksIssues: RiskIssue[] = [
  { id: 'g-ri1', tenantId: T, projectId: 'g-p1', kind: 'Risk', title: 'Keterlambatan pasokan bata ringan', description: 'Supplier utama kekurangan stok; pengiriman mundur ±2 minggu.', category: 'Schedule', impact: 4, likelihood: 4, mitigation: 'Aktifkan supplier cadangan; pesan 3 minggu lebih awal.', picId: 'g-e8', targetDate: '2026-12-10', status: 'Mitigating' },
  { id: 'g-ri2', tenantId: T, projectId: 'g-p1', kind: 'Risk', title: 'Curah hujan tinggi Desember–Februari', description: 'Pengecoran dan pekerjaan atap berpotensi tertunda.', category: 'Schedule', impact: 3, likelihood: 4, mitigation: 'Prioritaskan pekerjaan atap; siapkan terpal & pompa air.', picId: 'g-e8', targetDate: '2026-12-20', status: 'Monitoring' },
  { id: 'g-ri3', tenantId: T, projectId: 'g-p1', kind: 'Issue', title: 'Retak rambut dinding unit A-12', description: 'Ditemukan saat QC internal; berpotensi komplain konsumen.', category: 'Quality', impact: 3, likelihood: 5, mitigation: 'Perbaikan plester & acian; cek ulang unit sederet.', picId: 'g-e10', targetDate: '2026-11-30', status: 'Open' },
  { id: 'g-ri4', tenantId: T, projectId: 'g-p2', kind: 'Risk', title: 'Kenaikan harga besi beton ±8%', description: 'Harga besi naik sejak Oktober; menekan pos material.', category: 'Cost', impact: 4, likelihood: 3, mitigation: 'Kunci harga dengan PO 3 bulan; evaluasi spesifikasi.', picId: 'g-e12', targetDate: '2026-12-15', status: 'Mitigating' },
  { id: 'g-ri5', tenantId: T, projectId: 'g-p2', kind: 'Issue', title: 'PBG blok F belum terbit', description: 'Pembangunan 16 unit blok F tertahan menunggu PBG.', category: 'Schedule', impact: 4, likelihood: 5, mitigation: 'Follow-up mingguan ke DPMPTSP; geser tim ke blok E.', picId: 'g-e15', targetDate: '2026-12-05', status: 'Open' },
  { id: 'g-ri6', tenantId: T, projectId: 'g-p4', kind: 'Issue', title: 'Klaim batas lahan oleh warga', description: 'Warga RT 05 mengklaim 120 m² di sisi saluran drainase.', category: 'Scope', impact: 3, likelihood: 4, mitigation: 'Pengukuran ulang bersama BPN; mediasi dengan kelurahan.', picId: 'g-e15', targetDate: '2026-12-12', status: 'Open' },
  { id: 'g-ri7', tenantId: T, projectId: 'g-p1', kind: 'Risk', title: 'Kecelakaan kerja di ketinggian', description: 'Pekerjaan atap 40 unit berjalan bersamaan.', category: 'Safety', impact: 5, likelihood: 2, mitigation: 'Wajib full body harness; toolbox meeting harian.', picId: 'g-e10', targetDate: '2027-01-31', status: 'Monitoring' },
  { id: 'g-ri8', tenantId: T, projectId: 'g-p3', kind: 'Risk', title: 'Mandor ruko belum terkontrak', description: 'Penawaran 2 mandor di atas HPS.', category: 'Resource', impact: 3, likelihood: 3, mitigation: 'Tender ulang dengan 3 mandor tambahan.', picId: 'g-e5', targetDate: '2026-12-20', status: 'Open' },
]

export const changeRequests: ChangeRequest[] = [
  { id: 'g-cr1', tenantId: T, projectId: 'g-p2', number: 'CR-BGV-01', title: 'Penambahan 8 unit tipe 45 di blok G', description: 'Menambah 8 unit dari sisa lahan blok G setelah revisi site plan.', reason: 'Permintaan pasar tinggi; disetujui marketing.', requestedById: 'g-e7', date: '2026-11-18', costImpact: 3_200_000_000, scheduleImpactDays: 45, resourceImpact: '+1 Pengawas Lapangan (Jan–Jun)', status: 'Pending Approval', history: [{ at: '2026-11-18', by: 'Dian Puspitasari', action: 'Submitted' }] },
  { id: 'g-cr2', tenantId: T, projectId: 'g-p1', number: 'CR-AKS-02', title: 'Upgrade kusen ke aluminium', description: 'Kusen kayu diganti aluminium untuk seluruh 120 unit.', reason: 'Masukan konsumen & standar kompetitor.', requestedById: 'g-e5', date: '2026-08-04', costImpact: 420_000_000, scheduleImpactDays: 0, resourceImpact: 'None', status: 'Approved', history: [{ at: '2026-08-04', by: 'Arief Kurniawan', action: 'Submitted' }, { at: '2026-08-06', by: 'Melati Sukma', action: 'Finance reviewed' }, { at: '2026-08-08', by: 'Hendro Wibisono', action: 'Approved' }] },
  { id: 'g-cr3', tenantId: T, projectId: 'g-p4', number: 'CR-INF-01', title: 'Perpanjangan jadwal drainase 30 hari', description: 'Pekerjaan U-ditch tertunda musim hujan.', reason: 'Curah hujan di atas normal.', requestedById: 'g-e7', date: '2026-10-20', costImpact: 0, scheduleImpactDays: 30, resourceImpact: 'None', status: 'Implemented', history: [{ at: '2026-10-20', by: 'Dian Puspitasari', action: 'Submitted' }, { at: '2026-10-22', by: 'Hendro Wibisono', action: 'Approved' }, { at: '2026-11-01', by: 'Dian Puspitasari', action: 'Implemented' }] },
]

/* ───────────────────────── Business: RAB & biaya ───────────────────────── */

export const costCategories: CostCategory[] = [
  ['g-cc1', 'LHN', 'Lahan & Perizinan', 'Pembelian lahan, BPHTB, PBG, site plan, sertifikat'],
  ['g-cc2', 'PMT', 'Pematangan Lahan', 'Land clearing, cut & fill, pemadatan'],
  ['g-cc3', 'INF', 'Infrastruktur & Fasum', 'Jalan, drainase, listrik kawasan, taman, masjid'],
  ['g-cc4', 'MAT', 'Material Bangunan', 'Besi, semen, bata ringan, baja ringan, genteng, keramik'],
  ['g-cc5', 'UPH', 'Upah & Subkontraktor', 'Borongan mandor, subkon MEP, tenaga harian'],
  ['g-cc6', 'MKT', 'Marketing & Penjualan', 'Iklan, pameran, brosur, komisi agen'],
  ['g-cc7', 'OPS', 'Overhead & Lain-lain', 'Direksi keet, keamanan, utilitas proyek, kontinjensi'],
].map(([id, code, name, description]) => ({ id, tenantId: T, code, name, description }))

const lines = (vals: number[]) => vals.map((amount, i) => ({ categoryId: `g-cc${i + 1}`, amount }))
export const budgets: Budget[] = [
  { id: 'g-bg1', tenantId: T, projectId: 'g-p1', version: 1, status: 'Superseded', isActive: false, preparedById: 'g-e5', preparedAt: '2025-10-15', approvedAt: '2025-10-28', reason: 'RAB awal', lines: lines([8.5e9, 2.2e9, 3.1e9, 17.98e9, 9.6e9, 1.4e9, 1.8e9]) },
  { id: 'g-bg2', tenantId: T, projectId: 'g-p1', version: 2, status: 'Approved', isActive: true, preparedById: 'g-e5', preparedAt: '2026-08-06', approvedAt: '2026-08-08', reason: 'CR-AKS-02 upgrade kusen aluminium (+Rp420 jt material)', lines: lines([8.5e9, 2.2e9, 3.1e9, 18.4e9, 9.6e9, 1.4e9, 1.8e9]) },
  { id: 'g-bg3', tenantId: T, projectId: 'g-p2', version: 1, status: 'Approved', isActive: true, preparedById: 'g-e7', preparedAt: '2026-03-10', approvedAt: '2026-03-20', reason: 'RAB awal', lines: lines([6.8e9, 1.6e9, 2.4e9, 14.2e9, 7.4e9, 1.1e9, 1.5e9]) },
  { id: 'g-bg4', tenantId: T, projectId: 'g-p3', version: 1, status: 'Pending Approval', isActive: false, preparedById: 'g-e5', preparedAt: '2026-11-14', reason: 'RAB awal ruko', lines: lines([3.2e9, 0.4e9, 0.6e9, 5.8e9, 3.1e9, 0.9e9, 0.7e9]) },
  { id: 'g-bg5', tenantId: T, projectId: 'g-p4', version: 1, status: 'Approved', isActive: true, preparedById: 'g-e7', preparedAt: '2025-08-12', approvedAt: '2025-08-25', reason: 'RAB awal PSU', lines: lines([0, 0.9e9, 7.8e9, 1.2e9, 2.6e9, 0, 0.5e9]) },
  { id: 'g-bg6', tenantId: T, projectId: 'g-p5', version: 1, status: 'Approved', isActive: true, preparedById: 'g-e5', preparedAt: '2024-07-10', approvedAt: '2024-07-22', reason: 'RAB awal', lines: lines([4.1e9, 1.1e9, 1.3e9, 9.2e9, 4.9e9, 0.8e9, 0.9e9]) },
  { id: 'g-bg7', tenantId: T, projectId: 'g-p6', version: 1, status: 'Draft', isActive: false, preparedById: 'g-e7', preparedAt: '2026-11-19', reason: 'Estimasi awal untuk keputusan akuisisi lahan', lines: lines([12.5e9, 2.4e9, 3.3e9, 16.5e9, 8.8e9, 1.6e9, 2e9]) },
]

type ExpSeed = [string, number, number, string, string, string, Expense['status'], boolean?, boolean?]
// [project, category (1–7), amount, date, submitter, description, status, outOfBudget, emergency]
const expSeeds: ExpSeed[] = [
  ['g-p1', 1, 8_200_000_000, '2025-11-05', 'g-e5', 'Pelunasan lahan blok A–D (2,6 ha) + BPHTB', 'Paid'],
  ['g-p1', 1, 320_000_000, '2025-12-10', 'g-e15', 'Retribusi PBG & pengesahan site plan', 'Paid'],
  ['g-p1', 2, 2_050_000_000, '2026-01-20', 'g-e8', 'Cut & fill dan pemadatan blok A–D', 'Paid'],
  ['g-p1', 4, 4_100_000_000, '2026-03-02', 'g-e12', 'Material batch 1 — besi, semen, pasir (pondasi)', 'Paid'],
  ['g-p1', 5, 1_900_000_000, '2026-04-15', 'g-e12', 'Termin 1 borongan mandor (pondasi & sloof)', 'Paid'],
  ['g-p1', 4, 3_600_000_000, '2026-06-01', 'g-e12', 'Material batch 2 — bata ringan, kolom, ring balok', 'Paid'],
  ['g-p1', 5, 2_100_000_000, '2026-07-20', 'g-e12', 'Termin 2 borongan mandor (dinding & struktur)', 'Paid'],
  ['g-p1', 4, 1_400_000_000, '2026-08-25', 'g-e8', 'Baja ringan & genteng metal pasir', 'Paid'],
  ['g-p1', 4, 420_000_000, '2026-09-10', 'g-e8', 'Kusen aluminium 120 unit (CR-AKS-02)', 'Paid'],
  ['g-p1', 6, 420_000_000, '2026-09-18', 'g-e6', 'Pameran properti & iklan digital Q3', 'Paid'],
  ['g-p1', 5, 1_650_000_000, '2026-10-28', 'g-e12', 'Termin 3 borongan mandor (atap & MEP)', 'Approved'],
  ['g-p1', 7, 610_000_000, '2026-11-03', 'g-e8', 'Keamanan, direksi keet & utilitas proyek (Jan–Okt)', 'Approved'],
  ['g-p1', 4, 136_000_000, '2026-11-18', 'g-e10', 'Semen tambahan 2.000 sak untuk blok D', 'Pending Approval'],
  ['g-p1', 2, 48_000_000, '2026-11-21', 'g-e10', 'Sewa excavator tambahan — genangan setelah hujan', 'Pending Approval', false, true],
  ['g-p2', 1, 6_600_000_000, '2026-04-08', 'g-e7', 'Pelunasan lahan blok E–G + BPHTB', 'Paid'],
  ['g-p2', 2, 1_200_000_000, '2026-06-12', 'g-e9', 'Cut & fill blok E–G', 'Paid'],
  ['g-p2', 4, 1_300_000_000, '2026-09-05', 'g-e12', 'Material batch 1 — pondasi blok E', 'Paid'],
  ['g-p2', 5, 450_000_000, '2026-10-30', 'g-e12', 'Termin 1 mandor blok E', 'Approved'],
  ['g-p2', 6, 35_000_000, '2026-11-20', 'g-e16', 'Open house & brosur Bougenville (di luar RAB)', 'Pending Approval', true],
  ['g-p2', 5, 18_000_000, '2026-11-14', 'g-e11', 'Upah lembur pengecoran pondasi blok E', 'Returned'],
  ['g-p3', 1, 210_000_000, '2026-10-20', 'g-e15', 'Konsultan perizinan PBG ruko', 'Approved'],
  ['g-p4', 3, 2_400_000_000, '2026-02-18', 'g-e9', 'Saluran drainase U-ditch tahap 1', 'Paid'],
  ['g-p4', 3, 3_100_000_000, '2026-07-10', 'g-e9', 'Lapis pondasi & pengaspalan jalan utama', 'Paid'],
  ['g-p4', 5, 1_200_000_000, '2026-09-01', 'g-e11', 'Subkon pekerjaan taman & gerbang', 'Approved'],
  ['g-p5', 1, 4_100_000_000, '2024-08-10', 'g-e5', 'Lahan & perizinan Cluster Cempaka', 'Paid'],
  ['g-p5', 2, 1_150_000_000, '2024-10-05', 'g-e8', 'Pematangan lahan Cempaka', 'Paid'],
  ['g-p5', 3, 1_300_000_000, '2025-01-15', 'g-e8', 'Jalan lingkungan & drainase Cempaka', 'Paid'],
  ['g-p5', 4, 9_650_000_000, '2025-05-20', 'g-e12', 'Material bangunan 64 unit (total)', 'Paid'],
  ['g-p5', 5, 5_050_000_000, '2025-11-30', 'g-e12', 'Borongan mandor 64 unit (total)', 'Paid'],
  ['g-p5', 6, 780_000_000, '2025-12-15', 'g-e6', 'Marketing & komisi agen Cempaka', 'Paid'],
  ['g-p5', 7, 950_000_000, '2026-06-30', 'g-e8', 'Overhead proyek Cempaka', 'Paid'],
]
export const expenses: Expense[] = expSeeds.map(([projectId, cat, amount, date, submittedById, description, status, outOfBudget, emergency], i) => ({
  id: `g-ex${i + 1}`, tenantId: T, number: `GEX-${date.slice(2, 4)}${date.slice(5, 7)}-${String(i + 1).padStart(3, '0')}`,
  projectId, categoryId: `g-cc${cat}`, submittedById, date, amount, description,
  hasReceipt: status !== 'Returned', outOfBudget: !!outOfBudget, emergency: !!emergency, status,
}))

/* ───────────────────────── Evaluations ───────────────────────── */

function scoreFor(kpi: KpiDefinition, target: number, actual: number) {
  const ratio = kpi.direction === 'Lower is better' ? target / Math.max(actual, 0.0001) : actual / target
  return Math.max(1, Math.min(5, Math.round((ratio * 4 - 0.4) * 2) / 2))
}
export const evaluations: Evaluation[] = []
const pmOf: Record<string, { pm: string; projectId: string }> = {}
for (const m of projectMembers) if (m.role !== 'Project Manager' && m.role !== 'Project Sponsor') pmOf[m.employeeId] ??= { pm: projects.find((p) => p.id === m.projectId)!.pmId, projectId: m.projectId }
for (const period of evaluationPeriods) {
  for (const e of employees) {
    if (!e.managerId) continue
    const pk = positionKpis.filter((x) => x.positionId === e.positionId)
    let status: Evaluation['status'] = 'Published'
    if (period.id === 'g-ep-nov') {
      const order: Evaluation['status'][] = ['Not Started', 'Submitted', 'Manager Reviewed', 'Submitted', 'Not Started']
      status = e.id === 'g-e10' ? 'Not Started' : e.id === 'g-e11' ? 'Submitted' : e.id === 'g-e12' ? 'Manager Reviewed' : order[Number(e.id.slice(3)) % order.length]
    }
    const items = pk.map((x) => {
      const kpi = kpiDefinitions.find((k) => k.id === x.kpiId)!
      const variance = 0.8 + rand() * 0.36
      const actualRaw = kpi.direction === 'Lower is better' ? x.target / variance : x.target * variance
      const actual = kpi.unit === 'IDR' ? Math.round(actualRaw / 1e7) * 1e7 : Math.round(actualRaw * 10) / 10
      const filled = status !== 'Not Started'
      const s = scoreFor(kpi, x.target, actual)
      return {
        kpiId: x.kpiId, weight: x.weight, target: x.target,
        actual: filled ? actual : undefined,
        selfScore: filled ? Math.min(5, s + (rand() > 0.6 ? 0.5 : 0)) : undefined,
        managerScore: status === 'Manager Reviewed' || status === 'HR Validated' || status === 'Published' ? s : undefined,
        evidence: filled ? (kpi.source === 'Project' ? 'Laporan progres & checklist QC proyek' : kpi.source === 'Finance' ? 'Laporan biaya vs RAB' : 'Dokumen pendukung terlampir') : undefined,
      }
    })
    const final = items.every((i) => i.managerScore !== undefined) ? Math.round((items.reduce((a, i) => a + i.weight * (i.managerScore ?? 0), 0) / 100) * 100) / 100 : undefined
    const pm = pmOf[e.id]
    evaluations.push({
      id: `g-ev-${period.id}-${e.id}`, tenantId: T, periodId: period.id, employeeId: e.id, evaluatorId: e.managerId, status, items,
      projectFeedback: pm && status !== 'Not Started' ? [{ projectId: pm.projectId, pmId: pm.pm, rating: Math.round((3.5 + rand() * 1.4) * 2) / 2, notes: 'Disiplin di lapangan dan responsif terhadap temuan QC. Perlu lebih rapi dalam laporan harian.' }] : [],
      finalScore: final,
      managerNote: final ? (final >= 4 ? 'Bulan yang kuat — target utama terlampaui.' : final >= 3 ? 'Kinerja baik; sesuai ekspektasi.' : 'Perlu rencana perbaikan yang terarah.') : undefined,
    })
  }
}

export const objectives: Objective[] = [
  { id: 'g-ok1', tenantId: T, title: 'Serah terima 180 unit sepanjang 2026', level: 'Company', ownerId: 'g-e1', period: 'FY2026', status: 'At Risk', keyResults: [{ title: 'Unit BAST ke konsumen', target: 180, current: 142, unit: 'unit' }, { title: 'Nilai penjualan', target: 150, current: 118, unit: 'Rp M' }, { title: 'Deviasi biaya proyek ≤ 5%', target: 5, current: 6.2, unit: '%' }] },
  { id: 'g-ok2', tenantId: T, title: 'Konstruksi tepat waktu & sesuai RAB', level: 'Department', ownerId: 'g-e2', departmentId: 'g-d2', period: 'H2 2026', status: 'At Risk', keyResults: [{ title: 'Progres fisik sesuai kurva-S', target: 95, current: 88, unit: '%' }, { title: 'Temuan QC per unit ≤ 3', target: 3, current: 3.4, unit: 'temuan' }, { title: 'Zero accident', target: 100, current: 100, unit: '%' }] },
  { id: 'g-ok3', tenantId: T, title: 'Percepat penjualan Cluster Bougenville', level: 'Department', ownerId: 'g-e6', departmentId: 'g-d3', period: 'Q4 2026', status: 'On Track', keyResults: [{ title: 'Booking unit', target: 60, current: 41, unit: 'unit' }, { title: 'Konversi leads ke booking', target: 25, current: 22, unit: '%' }] },
  { id: 'g-ok4', tenantId: T, title: 'Implementasi KPI berbasis jabatan', level: 'Department', ownerId: 'g-e3', departmentId: 'g-d6', period: 'H2 2026', status: 'On Track', keyResults: [{ title: 'KPI terdefinisi untuk semua jabatan', target: 15, current: 15, unit: 'jabatan' }, { title: 'Evaluasi bulanan selesai', target: 100, current: 92, unit: '%' }] },
  { id: 'g-ok5', tenantId: T, title: 'Sertifikasi Ahli K3 Konstruksi', level: 'Individual', ownerId: 'g-e10', departmentId: 'g-d2', period: 'H2 2026', status: 'On Track', keyResults: [{ title: 'Sertifikat Ahli K3', target: 1, current: 0, unit: 'sertifikat' }, { title: 'Skor audit K3 lapangan', target: 95, current: 96, unit: '%' }] },
]

export const trainings: Training[] = [
  { id: 'g-tr1', tenantId: T, title: 'Sertifikasi Ahli K3 Konstruksi', provider: 'Lembaga Sertifikasi K3', competencyId: 'g-cp4', startDate: '2026-12-01', durationHours: 40, cost: 9_500_000, participantIds: ['g-e10', 'g-e11'], status: 'Planned' },
  { id: 'g-tr2', tenantId: T, title: 'SKK Manajer Lapangan Pelaksanaan Gedung', provider: 'LSP Konstruksi', competencyId: 'g-cp1', startDate: '2026-09-14', durationHours: 24, cost: 7_000_000, participantIds: ['g-e8', 'g-e9'], status: 'Completed' },
  { id: 'g-tr3', tenantId: T, title: 'Teknik Closing Penjualan Properti', provider: 'Internal — Yoga Pratama', competencyId: 'g-cp7', startDate: '2026-11-20', durationHours: 8, cost: 0, participantIds: ['g-e16', 'g-e19'], status: 'Ongoing' },
  { id: 'g-tr4', tenantId: T, title: 'Estimasi RAB dengan Software', provider: 'Mitra QS', competencyId: 'g-cp2', startDate: '2026-10-06', durationHours: 16, cost: 6_000_000, participantIds: ['g-e12', 'g-e13'], status: 'Completed' },
]

/* ───────────────────────── Approvals ───────────────────────── */
export const approvals: Approval[] = [
  { id: 'g-ap1', tenantId: T, entityType: 'budget', entityId: 'g-bg4', projectId: 'g-p3', title: 'RAB v1 — Ruko Griya Boulevard', amount: 14_700_000_000, requestedById: 'g-e5', requestedAt: '2026-11-14T10:00:00', status: 'Pending', steps: [{ role: 'Finance', label: 'Financial review', status: 'Pending' }, { role: 'Director', label: 'Final approval', status: 'Waiting' }] },
  { id: 'g-ap2', tenantId: T, entityType: 'expense', entityId: 'g-ex13', projectId: 'g-p1', title: 'EXP — Semen tambahan 2.000 sak blok D', amount: 136_000_000, requestedById: 'g-e10', requestedAt: '2026-11-18T14:20:00', status: 'Pending', steps: [{ role: 'Project Manager', label: 'PM approval', status: 'Approved', decidedBy: 'Arief Kurniawan', decidedAt: '2026-11-19T08:30:00' }, { role: 'Finance', label: 'Finance approval (> Rp25 jt)', status: 'Pending' }] },
  { id: 'g-ap3', tenantId: T, entityType: 'expense', entityId: 'g-ex14', projectId: 'g-p1', title: 'EXP — Sewa excavator tambahan (darurat)', amount: 48_000_000, requestedById: 'g-e10', requestedAt: '2026-11-21T16:00:00', status: 'Pending', description: 'Pengeluaran darurat — genangan air setelah hujan deras.', steps: [{ role: 'Project Manager', label: 'PM approval', status: 'Pending' }, { role: 'Finance', label: 'Finance approval (> Rp25 jt)', status: 'Waiting' }] },
  { id: 'g-ap4', tenantId: T, entityType: 'changeRequest', entityId: 'g-cr1', projectId: 'g-p2', title: 'CR-BGV-01 — Penambahan 8 unit tipe 45', amount: 3_200_000_000, requestedById: 'g-e7', requestedAt: '2026-11-18T11:00:00', status: 'Pending', steps: [{ role: 'Finance', label: 'Cost impact review', status: 'Pending' }, { role: 'Director', label: 'Approve change', status: 'Waiting' }] },
  { id: 'g-ap5', tenantId: T, entityType: 'expense', entityId: 'g-ex19', projectId: 'g-p2', title: 'EXP — Open house & brosur (di luar RAB)', amount: 35_000_000, requestedById: 'g-e16', requestedAt: '2026-11-20T09:00:00', status: 'Pending', description: 'Pengeluaran di luar anggaran memerlukan persetujuan Finance dan Director.', steps: [{ role: 'Finance', label: 'Finance approval', status: 'Approved', decidedBy: 'Melati Sukma', decidedAt: '2026-11-21T10:00:00' }, { role: 'Director', label: 'Director approval (out of budget)', status: 'Pending' }] },
  { id: 'g-ap6', tenantId: T, entityType: 'budget', entityId: 'g-bg2', projectId: 'g-p1', title: 'RAB v2 (revisi) — Cluster Akasia', amount: 45_000_000_000, requestedById: 'g-e5', requestedAt: '2026-08-06T09:00:00', status: 'Approved', steps: [{ role: 'Finance', label: 'Financial review', status: 'Approved', decidedBy: 'Melati Sukma', decidedAt: '2026-08-07T10:00:00' }, { role: 'Director', label: 'Final approval', status: 'Approved', decidedBy: 'Hendro Wibisono', decidedAt: '2026-08-08T15:00:00' }] },
]

/* ───────────────────────── Workspace admin ───────────────────────── */
const roleOf: Record<string, WorkspaceUser['roles']> = {
  'g-e1': ['Director'], 'g-e2': ['Department Head', 'Project Manager'], 'g-e3': ['HR'], 'g-e4': ['Finance'], 'g-e5': ['Project Manager'],
  'g-e6': ['Business Development', 'Department Head'], 'g-e7': ['Project Manager'], 'g-e14': ['Finance'], 'g-e15': ['Department Head'], 'g-e17': ['Workspace Admin'],
}
export const workspaceUsers: WorkspaceUser[] = employees.map((e, i) => ({
  id: `g-wu-${e.id}`, tenantId: T, employeeId: e.id, name: e.name, email: e.email, roles: roleOf[e.id] ?? ['Employee'],
  status: e.id === 'g-e19' ? 'Invited' : 'Active', lastActive: d(addDays(parseISO(TODAY), -(i % 3))),
}))

export const workspaceSettings: WorkspaceSettings[] = [
  {
    id: 'ws-griya', tenantId: T, templateId: 'tpl-property', companyName: 'PT Griya Asri Properti', legalName: 'PT Griya Asri Properti Indonesia', industry: 'Property Development',
    address: 'Jl. Raya Cikarang–Cibarusah Km 3, Bekasi 17530', npwp: '02.345.678.9-413.000', currency: 'IDR', timezone: 'Asia/Jakarta (WIB)',
    fiscalYearStart: 'January', evaluationCycle: 'Monthly', allocationAvailableMax: 79, allocationOptimalMax: 100,
    expenseLevel1: 25_000_000, expenseLevel2: 250_000_000, overheadMethod: 'Direct Cost', revenueRecognition: 'Milestone',
    timesheetPolicy: 'Tidak digunakan — progres dicatat per task dan milestone.', defaultTaxRate: 11,
  },
]

export const auditLogs: AuditLog[] = [
  { id: 'g-al1', tenantId: T, actor: 'Melati Sukma', action: 'Approved (Finance)', entity: 'EXP — Open house & brosur', at: '2026-11-21T10:00:00' },
  { id: 'g-al2', tenantId: T, actor: 'Dian Puspitasari', action: 'Submitted change request', entity: 'CR-BGV-01', at: '2026-11-18T11:00:00' },
  { id: 'g-al3', tenantId: T, actor: 'Arief Kurniawan', action: 'Submitted budget', entity: 'RAB v1 — Ruko Griya Boulevard', at: '2026-11-14T10:00:00' },
  { id: 'g-al4', tenantId: T, actor: 'Ratih Permatasari', action: 'Opened evaluation period', entity: 'November 2026', at: '2026-11-01T08:00:00' },
]
