import { useEffect, useMemo, useState } from "react";
import { fetchKinerjaBootstrap } from "@/features/kinerja/api/kinerjaApi";
import { Badge } from "@/shared/components/Badge";
import { DataTable } from "@/shared/components/DataTable";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { KinerjaBootstrap } from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

type ModuleKey =
  | "exploration"
  | "employees"
  | "work-units"
  | "teams"
  | "logbook"
  | "assignment"
  | "monitoring-logbook"
  | "monitoring-assignment"
  | "activity-report"
  | "ckp-recommendation";

const defaultState: KinerjaBootstrap = {
  summary: { totalEmployees: 0, totalUnits: 0, totalTeams: 0, totalAssignments: 0, totalLogbooks: 0 },
  employeePreview: [],
  workUnitPreview: [],
  teamPreview: [],
  assignmentPreview: [],
  logbookPreview: [],
  recommendationPreview: [],
  reportPreview: [],
  activityTimeline: []
};

const statusTone = (value: string) => {
  const normalized = String(value || "").toLowerCase();
  if (["selesai", "disetujui", "aktif", "direkomendasikan"].includes(normalized)) return "success" as const;
  if (["berjalan", "ditinjau", "dikirim", "menunggu"].includes(normalized)) return "neutral" as const;
  return "warning" as const;
};

const moduleConfig: Record<ModuleKey, { title: string; badge: string; description: string; summary: string }> = {
  exploration: {
    title: "Eksplorasi Kinerja",
    badge: "Tahap 4",
    description: "Halaman eksplorasi dibuat lebih detail agar pencarian data pegawai, unit kerja, tim, dan aktivitas lebih menyerupai pola analitik Majapahit.",
    summary: "Gunakan filter fokus dan pencarian untuk membentuk tampilan eksplorasi yang lebih luas."
  },
  employees: {
    title: "Pegawai",
    badge: "Eksplorasi · Pegawai",
    description: "Eksplorasi pegawai dengan ringkasan penugasan, aktivitas, dan status aktif dalam satu tampilan yang lebih detail.",
    summary: "Daftar pegawai dibuat lebih kaya agar mudah dipakai dalam pembacaan kinerja individu."
  },
  "work-units": {
    title: "Satuan Kerja",
    badge: "Eksplorasi · Satuan Kerja",
    description: "Eksplorasi satuan kerja untuk melihat hubungan unit, tim, anggota, dan penugasan secara lebih rinci.",
    summary: "Tampilan ini membantu melihat beban dan sebaran kerja antar unit."
  },
  teams: {
    title: "Tim Kerja",
    badge: "Eksplorasi · Tim",
    description: "Eksplorasi detail tim kerja dengan fokus, ketua, anggota, dan keterkaitan penugasan / aktivitas.",
    summary: "Nuansa tampilan dibuat lebih visual agar pimpinan cepat mengenali struktur tim kerja."
  },
  logbook: {
    title: "Aktivitas",
    badge: "Eksplorasi · Aktivitas",
    description: "Tampilan awal aktivitas tetap tersedia untuk melihat daftar aktivitas secara ringkas.",
    summary: "Untuk input detail gunakan submenu Aktivitas dan Monitoring Aktivitas."
  },
  assignment: {
    title: "Penugasan",
    badge: "Eksplorasi · Penugasan",
    description: "Tampilan awal penugasan tetap tersedia untuk melihat penugasan secara ringkas.",
    summary: "Untuk pengelolaan detail gunakan submenu Penugasan dan Monitoring Penugasan."
  },
  "monitoring-logbook": {
    title: "Monitoring Aktivitas",
    badge: "Eksplorasi · Monitoring",
    description: "Monitoring aktivitas tetap tersedia untuk ringkasan status aktivitas pegawai.",
    summary: "Tahap 4 memfokuskan eksplorasi detail pada Pegawai, Satuan Kerja, dan Tim Kerja."
  },
  "monitoring-assignment": {
    title: "Monitoring Penugasan",
    badge: "Eksplorasi · Monitoring",
    description: "Monitoring penugasan tetap tersedia untuk ringkasan progres penugasan.",
    summary: "Tahap 4 memfokuskan eksplorasi detail pada Pegawai, Satuan Kerja, dan Tim Kerja."
  },
  "activity-report": {
    title: "Report Aktivitas",
    badge: "Eksplorasi · Report",
    description: "Report aktivitas tetap tersedia sebagai rekap bulanan aktivitas pegawai.",
    summary: "Gunakan submenu khusus untuk melihat detail report dan export."
  },
  "ckp-recommendation": {
    title: "Rekomendasi CKP",
    badge: "Eksplorasi · Rekomendasi",
    description: "Rekomendasi CKP tetap tersedia sebagai ringkasan nilai dan status rekomendasi.",
    summary: "Gunakan submenu khusus untuk approval berjenjang dan tindak lanjut."
  }
};

export const KinerjaModulePage = ({ moduleKey }: { moduleKey: ModuleKey }) => {
  const [data, setData] = useState<KinerjaBootstrap>(defaultState);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [focusMode, setFocusMode] = useState<"pegawai" | "satuan-kerja" | "tim-kerja" | "aktivitas">("pegawai");

  const config = moduleConfig[moduleKey];

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const result = await fetchKinerjaBootstrap();
      setData(result);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || `Menu ${config.title} belum dapat dimuat`);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [moduleKey]);

  const filteredEmployees = useMemo(
    () => data.employeePreview.filter((item) => `${item.fullName} ${item.nip} ${item.position}`.toLowerCase().includes(search.toLowerCase())),
    [data.employeePreview, search]
  );
  const filteredUnits = useMemo(
    () => data.workUnitPreview.filter((item) => `${item.unitName} ${item.unitCode} ${item.leaderName}`.toLowerCase().includes(search.toLowerCase())),
    [data.workUnitPreview, search]
  );
  const filteredTeams = useMemo(
    () => data.teamPreview.filter((item) => `${item.teamName} ${item.workUnitName} ${item.leaderName} ${item.focus}`.toLowerCase().includes(search.toLowerCase())),
    [data.teamPreview, search]
  );
  const filteredActivities = useMemo(
    () => data.activityTimeline.filter((item) => `${item.title} ${item.description} ${item.status}`.toLowerCase().includes(search.toLowerCase())),
    [data.activityTimeline, search]
  );

  const explorationDataset = useMemo(() => {
    switch (focusMode) {
      case "pegawai":
        return {
          headers: ["Pegawai", "Jabatan", "Penugasan", "Aktivitas", "Status"],
          body: filteredEmployees.map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.fullName}</strong>
                <div className="muted-text">{item.nip}</div>
              </td>
              <td>{item.position}</td>
              <td>{item.assignmentCount}</td>
              <td>{item.logbookCount}</td>
              <td><Badge text={item.activeStatus} tone={item.activeStatus === "aktif" ? "success" : "warning"} /></td>
            </tr>
          ))
        };
      case "satuan-kerja":
        return {
          headers: ["Satuan Kerja", "Kode", "Tim", "Anggota", "Pimpinan"],
          body: filteredUnits.map((item) => (
            <tr key={item.id}>
              <td><strong>{item.unitName}</strong></td>
              <td>{item.unitCode}</td>
              <td>{item.totalTeams}</td>
              <td>{item.totalMembers}</td>
              <td>{item.leaderName}</td>
            </tr>
          ))
        };
      case "tim-kerja":
        return {
          headers: ["Tim Kerja", "Satuan Kerja", "Ketua", "Fokus", "Status"],
          body: filteredTeams.map((item) => (
            <tr key={item.id}>
              <td><strong>{item.teamName}</strong></td>
              <td>{item.workUnitName}</td>
              <td>{item.leaderName}</td>
              <td>{item.focus || "-"}</td>
              <td><Badge text={item.status} tone={statusTone(item.status)} /></td>
            </tr>
          ))
        };
      default:
        return {
          headers: ["Tanggal", "Aktivitas", "Deskripsi", "Status"],
          body: filteredActivities.map((item, index) => (
            <tr key={`${item.date}-${item.title}-${index}`}>
              <td>{item.date}</td>
              <td><strong>{item.title}</strong></td>
              <td>{item.description}</td>
              <td><Badge text={item.status} tone={statusTone(item.status)} /></td>
            </tr>
          ))
        };
    }
  }, [filteredActivities, filteredEmployees, filteredTeams, filteredUnits, focusMode]);

  const detailedPanel = useMemo(() => {
    if (moduleKey === "employees") {
      return {
        cards: [
          { title: "Pegawai Aktif", value: data.summary.totalEmployees, caption: "Siap dipantau pada modul Kinerja" },
          { title: "Penugasan", value: data.summary.totalAssignments, caption: "Penugasan yang terhubung ke pegawai" },
          { title: "Logbook", value: data.summary.totalLogbooks, caption: "Aktivitas yang sudah dicatat" },
          { title: "Rekomendasi", value: data.recommendationPreview.length, caption: "Draft rekomendasi CKP per pegawai" }
        ],
        headers: ["Pegawai", "Jabatan", "Penugasan", "Aktivitas", "Status"],
        body: filteredEmployees.map((item) => (
          <tr key={item.id}>
            <td>
              <strong>{item.fullName}</strong>
              <div className="muted-text">{item.nip}</div>
            </td>
            <td>{item.position}</td>
            <td>{item.assignmentCount}</td>
            <td>{item.logbookCount}</td>
            <td><Badge text={item.activeStatus} tone={item.activeStatus === "aktif" ? "success" : "warning"} /></td>
          </tr>
        )),
        notes: [
          "Cari pegawai berdasarkan nama, NIP, atau jabatan.",
          "Halaman ini dirancang sebagai pintu eksplorasi individu pegawai.",
          "Penugasan dan aktivitas ditampilkan dalam ringkasan agar mudah dibaca cepat."
        ]
      };
    }

    if (moduleKey === "work-units") {
      return {
        cards: [
          { title: "Satuan Kerja", value: data.summary.totalUnits, caption: "Unit kerja aktif pada modul Kinerja" },
          { title: "Tim Aktif", value: data.summary.totalTeams, caption: "Tim yang terhubung ke unit kerja" },
          { title: "Pegawai", value: data.summary.totalEmployees, caption: "Pegawai yang dipetakan ke unit" },
          { title: "Penugasan", value: data.summary.totalAssignments, caption: "Penugasan per unit kerja" }
        ],
        headers: ["Satuan Kerja", "Kode", "Pimpinan", "Tim", "Anggota"],
        body: filteredUnits.map((item) => (
          <tr key={item.id}>
            <td><strong>{item.unitName}</strong></td>
            <td>{item.unitCode}</td>
            <td>{item.leaderName}</td>
            <td>{item.totalTeams}</td>
            <td>{item.totalMembers}</td>
          </tr>
        )),
        notes: [
          "Gunakan halaman ini untuk membaca sebaran tim dan anggota per unit.",
          "Cocok dipakai untuk memantau kecukupan struktur kerja antar unit.",
          "Detail lebih lanjut bisa diteruskan ke halaman Tim Kerja atau Monitoring Penugasan."
        ]
      };
    }

    if (moduleKey === "teams") {
      return {
        cards: [
          { title: "Tim Kerja", value: data.summary.totalTeams, caption: "Daftar tim kerja aktif" },
          { title: "Satuan Kerja", value: data.summary.totalUnits, caption: "Tim dikelompokkan berdasarkan unit kerja" },
          { title: "Penugasan", value: data.summary.totalAssignments, caption: "Penugasan yang terkait ke tim kerja" },
          { title: "Timeline", value: data.activityTimeline.length, caption: "Aktivitas tim yang terekam" }
        ],
        headers: ["Tim Kerja", "Satuan Kerja", "Ketua", "Fokus", "Status"],
        body: filteredTeams.map((item) => (
          <tr key={item.id}>
            <td><strong>{item.teamName}</strong></td>
            <td>{item.workUnitName}</td>
            <td>{item.leaderName}</td>
            <td>{item.focus || "-"}</td>
            <td><Badge text={item.status} tone={statusTone(item.status)} /></td>
          </tr>
        )),
        notes: [
          "Fokus kinerja membantu melihat peran utama tiap tim.",
          "Tampilan dibuat lebih padat agar mudah dipakai dalam monitoring pimpinan.",
          "Struktur tim dapat dihubungkan ke penugasan dan monitoring aktivitas."
        ]
      };
    }

    return {
      cards: [
        { title: "Pegawai", value: data.summary.totalEmployees, caption: "Eksplorasi informasi individu" },
        { title: "Satuan Kerja", value: data.summary.totalUnits, caption: "Eksplorasi struktur unit kerja" },
        { title: "Tim Kerja", value: data.summary.totalTeams, caption: "Eksplorasi kolaborasi tim" },
        { title: "Aktivitas", value: data.summary.totalLogbooks, caption: "Eksplorasi logbook dan timeline" }
      ],
      headers: explorationDataset.headers,
      body: explorationDataset.body,
      notes: [
        "Pilih fokus eksplorasi untuk melihat data yang berbeda tanpa berpindah halaman.",
        "Pola ini meniru pendekatan eksplorasi Majapahit yang fleksibel dan kaya filter.",
        "Gunakan pencarian cepat untuk mempersempit tampilan sesuai kebutuhan rapat atau monitoring."
      ]
    };
  }, [data, explorationDataset.body, explorationDataset.headers, filteredEmployees, filteredTeams, filteredUnits, moduleKey]);

  if (isLoading && !detailedPanel.cards?.length) {
    return <PageState variant="loading" title={`Memuat ${config.title}`} description="Sedang menyiapkan tampilan eksplorasi detail modul Kinerja." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader title={config.title} description={config.description} badge={config.badge} meta={config.summary} />

      <div className="stats-grid stats-grid-four">
        {detailedPanel.cards.map((item) => (
          <div className="stats-card" key={item.title}>
            <span className="stats-label">{item.title}</span>
            <strong>{item.value}</strong>
            <small>{item.caption}</small>
          </div>
        ))}
      </div>

      {moduleKey === "exploration" ? (
        <div className="panel">
          <div className="panel-heading panel-heading-split">
            <div>
              <h3>Filter Eksplorasi</h3>
              <p>Pilih fokus eksplorasi dan gunakan kata kunci untuk membentuk tampilan detail yang lebih luas.</p>
            </div>
          </div>
          <div className="kinerja-toolbar kinerja-toolbar-wide">
            <label>
              <span>Fokus Data</span>
              <select value={focusMode} onChange={(event) => setFocusMode(event.target.value as typeof focusMode)}>
                <option value="pegawai">Pegawai</option>
                <option value="satuan-kerja">Satuan Kerja</option>
                <option value="tim-kerja">Tim Kerja</option>
                <option value="aktivitas">Aktivitas</option>
              </select>
            </label>
            <label className="field-full">
              <span>Pencarian</span>
              <input type="text" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama pegawai, tim, unit, atau aktivitas" />
            </label>
          </div>
        </div>
      ) : null}

      {(moduleKey === "employees" || moduleKey === "work-units" || moduleKey === "teams") ? (
        <div className="panel">
          <div className="panel-heading panel-heading-split">
            <div>
              <h3>Pencarian Detail</h3>
              <p>Gunakan pencarian cepat agar eksplorasi pegawai, unit, atau tim lebih fokus dan mudah dibaca.</p>
            </div>
          </div>
          <div className="kinerja-toolbar">
            <label className="field-full">
              <span>Kata Kunci</span>
              <input type="text" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Ketik nama, kode unit, ketua tim, fokus, atau jabatan" />
            </label>
          </div>
        </div>
      ) : null}

      <div className="two-column kinerja-two-column">
        <div className="panel">
          <div className="panel-heading">
            <h3>Cuplikan Data Detail</h3>
            <p>Tampilan eksplorasi dibuat lebih rinci agar lebih dekat dengan pola dashboard eksploratif Majapahit.</p>
          </div>
          <DataTable headers={detailedPanel.headers} errorMessage={errorMessage} onRetry={() => void loadData()}>
            {detailedPanel.body}
          </DataTable>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <h3>Insight Eksplorasi</h3>
            <p>Catatan cepat untuk membantu membaca hasil eksplorasi tanpa harus membuka seluruh modul turunannya.</p>
          </div>
          <div className="kinerja-note-list">
            {detailedPanel.notes.map((item) => (
              <div className="kinerja-note-item" key={item}>
                <p>{item}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
