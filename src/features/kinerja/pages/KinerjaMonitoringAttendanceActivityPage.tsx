import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import { useNavigate } from "react-router-dom";
import { fetchAttendanceAssessments } from "@/features/attendance/api/attendanceApi";
import { fetchKinerjaLookups, fetchKinerjaTeams } from "@/features/kinerja/api/kinerjaApi";
import { fetchTimekeeperMonitoring, type TimekeeperMonitoringItem } from "@/features/kinerja/api/timekeeperApi";
import {
  getMonthDateRange,
  getMonitoringPeriodRange,
  getMonthsInMonitoringRange,
  type MonitoringIntegratedPeriodProps
} from "@/features/kinerja/utils/monitoringPeriod";
import { MonitoringEmptyState, MonitoringIconButton, MonitoringKpiCard, MonitoringLoadingState, MonitoringStatusBadge } from "@/features/kinerja/components/monitoring/MonitoringShared";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { useToast } from "@/shared/components/ToastProvider";
import type {
  AttendanceAssessment,
  KinerjaLookups,
  KinerjaTeamRecord,
} from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

const openNativeDateInputPicker = (event: { currentTarget: HTMLInputElement & { showPicker?: () => void } }) => {
  const input = event.currentTarget;

  if (typeof input.showPicker !== "function") return;

  try {
    input.showPicker();
  } catch {
    // Browser can ignore this when the picker is already open.
  }
};

type AttendanceCategory = "sangat_baik" | "baik" | "cukup" | "perlu_perhatian";
type AttendanceTone = "green" | "blue" | "orange" | "red";

type AttendanceMonitoringFilters = {
  period: string;
  employeeId: number;
  teamId: number;
  category: "semua" | AttendanceCategory;
  keyword: string;
};

type AttendanceMonitoringRow = {
  id: number;
  employeeId: number;
  employeeName: string;
  position: string;
  teamId: number | null;
  teamName: string;
  attendanceDays: number;
  permissionDays: number | null;
  sickDays: number | null;
  alphaDays: number | null;
  percentage: number;
  category: AttendanceCategory;
  categoryLabel: string;
  tone: AttendanceTone;
  totalInfractions: number;
  warningCode: string;
  needsFollowUp: boolean;
};

type AttendanceKpiSummary = {
  averageAttendance: number;
  present: number;
  permission: number | null;
  sick: number | null;
  alpha: number | null;
};

const pageSize = 8;
const currentYear = new Date().getFullYear();

const defaultLookups: KinerjaLookups = {
  employees: [],
  workUnits: [],
  teams: [],
  teamStatuses: ["aktif", "arsip"],
  assignmentStatuses: ["draft", "berjalan", "selesai", "tertunda"],
  logbookStatuses: ["draft", "dikirim", "disetujui", "revisi"],
  recommendationStatuses: [
    "draf",
    "ditinjau",
    "direkomendasikan",
    "ditindaklanjuti",
    "ditolak",
  ],
  years: [],
  months: [],
};

const padDatePart = (value: number) => String(value).padStart(2, "0");

const getCurrentMonthValue = () => {
  const now = new Date();
  return `${now.getFullYear()}-${padDatePart(now.getMonth() + 1)}`;
};

const defaultFilters = (): AttendanceMonitoringFilters => ({
  period: getCurrentMonthValue(),
  employeeId: 0,
  teamId: 0,
  category: "semua",
  keyword: "",
});

const getPeriodParts = (period: string) => {
  const [yearValue, monthValue] = period.split("-").map(Number);
  const fallbackDate = new Date();
  const year = Number.isFinite(yearValue) ? yearValue : fallbackDate.getFullYear();
  const month = Number.isFinite(monthValue) ? monthValue : fallbackDate.getMonth() + 1;
  const startDate = `${year}-${padDatePart(month)}-01`;
  const endDate = `${year}-${padDatePart(month)}-${padDatePart(new Date(year, month, 0).getDate())}`;

  return { year, month, startDate, endDate };
};

const clampPercentage = (value: number | null | undefined) => {
  const numericValue = Number(value ?? 0);

  if (!Number.isFinite(numericValue)) return 0;
  if (numericValue < 0) return 0;
  if (numericValue > 100) return 100;

  return numericValue;
};

const formatPercent = (value: number) =>
  `${new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: Number.isInteger(value) ? 0 : 1,
  }).format(clampPercentage(value))}%`;

const formatNumber = (value: number) => new Intl.NumberFormat("id-ID").format(value);

const formatNullableNumber = (value: number | null) => (value === null ? "-" : formatNumber(value));

const normalizeText = (value: string | null | undefined) =>
  String(value || "")
    .trim()
    .toLowerCase();

const getAttendanceCategory = (
  percentage: number,
): Pick<AttendanceMonitoringRow, "category" | "categoryLabel" | "tone"> => {
  if (percentage >= 95) {
    return { category: "sangat_baik", categoryLabel: "Sangat Baik", tone: "green" };
  }

  if (percentage >= 85) {
    return { category: "baik", categoryLabel: "Baik", tone: "blue" };
  }

  if (percentage >= 75) {
    return { category: "cukup", categoryLabel: "Cukup", tone: "orange" };
  }

  return { category: "perlu_perhatian", categoryLabel: "Perlu Perhatian", tone: "red" };
};

const resolveTeamForEmployee = (employeeId: number, teams: KinerjaTeamRecord[]) => {
  const team = teams.find((item) => item.memberIds.includes(employeeId));

  return {
    teamId: team?.id ?? null,
    teamName: team?.teamName || "Tim belum tersedia",
  };
};

const buildWarningMap = (items: TimekeeperMonitoringItem[]) => {
  const map = new Map<number, string>();

  items.forEach((item) => {
    if (!item.employeeId || !item.warningCode) return;
    map.set(item.employeeId, item.warningCode);
  });

  return map;
};

const buildAttendanceRows = (
  records: AttendanceAssessment[],
  teams: KinerjaTeamRecord[],
  warnings: TimekeeperMonitoringItem[],
): AttendanceMonitoringRow[] => {
  const warningMap = buildWarningMap(warnings);
  const groupedRecords = new Map<
    number,
    {
      id: number;
      employeeId: number;
      employeeName: string;
      position: string;
      attendanceDays: number;
      totalInfractions: number;
      scoreTotal: number;
      scoreCount: number;
    }
  >();

  records.forEach((item) => {
    const employeeId = Number(item.employeeId || 0);
    if (!employeeId) return;

    const current = groupedRecords.get(employeeId);
    const monthlyScore = clampPercentage(item.monthlyScore);

    if (!current) {
      groupedRecords.set(employeeId, {
        id: Number(item.id || employeeId),
        employeeId,
        employeeName: item.employeeName || "Pegawai belum tersedia",
        position: item.position || "Jabatan belum tersedia",
        attendanceDays: Number(item.attendanceDays || 0),
        totalInfractions: Number(item.totalInfractions || 0),
        scoreTotal: monthlyScore,
        scoreCount: 1,
      });
      return;
    }

    current.attendanceDays += Number(item.attendanceDays || 0);
    current.totalInfractions += Number(item.totalInfractions || 0);
    current.scoreTotal += monthlyScore;
    current.scoreCount += 1;
  });

  return Array.from(groupedRecords.values()).map((item) => {
    const teamView = resolveTeamForEmployee(item.employeeId, teams);
    const percentage = item.scoreCount ? clampPercentage(item.scoreTotal / item.scoreCount) : 0;
    const categoryView = getAttendanceCategory(percentage);
    const warningCode = warningMap.get(item.employeeId) || "";
    const needsFollowUp = categoryView.category === "perlu_perhatian" || item.totalInfractions > 0 || Boolean(warningCode);

    return {
      id: item.id,
      employeeId: item.employeeId,
      employeeName: item.employeeName,
      position: item.position,
      teamId: teamView.teamId,
      teamName: teamView.teamName,
      attendanceDays: item.attendanceDays,
      permissionDays: null,
      sickDays: null,
      alphaDays: null,
      percentage,
      ...categoryView,
      totalInfractions: item.totalInfractions,
      warningCode,
      needsFollowUp,
    } satisfies AttendanceMonitoringRow;
  });
};

const getNullableTotal = (values: Array<number | null>) => {
  const availableValues = values.filter((value): value is number => value !== null);

  if (!availableValues.length) return null;

  return availableValues.reduce((total, value) => total + value, 0);
};

export const KinerjaMonitoringAttendanceActivityPage = ({
  externalPeriodType,
  externalPeriodFilters,
  hidePeriodControls = false,
}: MonitoringIntegratedPeriodProps = {}) => {
  const navigate = useNavigate();
  const toast = useToast();
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [teams, setTeams] = useState<KinerjaTeamRecord[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceAssessment[]>([]);
  const [timekeeperWarnings, setTimekeeperWarnings] = useState<TimekeeperMonitoringItem[]>([]);
  const [filters, setFilters] = useState<AttendanceMonitoringFilters>(() => defaultFilters());
  const [appliedFilters, setAppliedFilters] = useState<AttendanceMonitoringFilters>(() => defaultFilters());
  const [selectedRow, setSelectedRow] = useState<AttendanceMonitoringRow | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [activityWarningMessage, setActivityWarningMessage] = useState("");

  const effectivePeriodRange = useMemo(
    () => externalPeriodType && externalPeriodFilters
      ? getMonitoringPeriodRange(externalPeriodType, externalPeriodFilters)
      : getMonthDateRange(appliedFilters.period),
    [appliedFilters.period, externalPeriodFilters, externalPeriodType]
  );

  const loadData = useCallback(async () => {
    const periodMonths = getMonthsInMonitoringRange(effectivePeriodRange);
    setIsLoading(true);
    setErrorMessage("");
    setActivityWarningMessage("");

    try {
      const [lookupData, teamData, attendanceResults, activityMonitoringResult] = await Promise.all([
        fetchKinerjaLookups(),
        fetchKinerjaTeams(),
        Promise.all(
          periodMonths.map((period) =>
            fetchAttendanceAssessments({
              year: period.year,
              month: period.month,
              employeeId: appliedFilters.employeeId || undefined,
            })
          )
        ),
        fetchTimekeeperMonitoring({ date: effectivePeriodRange.endDate }).catch((error: any) => {
          setActivityWarningMessage(
            error?.response?.data?.message ||
              error?.message ||
              "Data aktivitas harian belum dapat dimuat.",
          );
          return { items: [] as TimekeeperMonitoringItem[] };
        }),
      ]);

      setLookups(lookupData || defaultLookups);
      setTeams(teamData);
      setAttendanceRecords(attendanceResults.flatMap((item) => item.data));
      setTimekeeperWarnings(activityMonitoringResult.items || []);
    } catch (error: any) {
      setErrorMessage(
        error?.response?.data?.message ||
          error?.message ||
          "Monitoring kehadiran dan aktivitas belum dapat dimuat.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [appliedFilters.employeeId, effectivePeriodRange]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setAppliedFilters({
      ...filters,
      keyword: filters.keyword.trim(),
    });
    setCurrentPage(1);
  }, [filters]);

  const attendanceRows = useMemo(
    () => buildAttendanceRows(attendanceRecords, teams, timekeeperWarnings),
    [attendanceRecords, teams, timekeeperWarnings],
  );

  const filteredRows = useMemo(() => {
    const keyword = normalizeText(appliedFilters.keyword);

    return attendanceRows.filter((item) => {
      if (appliedFilters.teamId && item.teamId !== appliedFilters.teamId) return false;
      if (appliedFilters.category !== "semua" && item.category !== appliedFilters.category) return false;

      if (!keyword) return true;

      return [item.employeeName, item.position, item.teamName, item.categoryLabel, item.warningCode]
        .join(" ")
        .toLowerCase()
        .includes(keyword);
    });
  }, [appliedFilters, attendanceRows]);

  const kpiSummary = useMemo<AttendanceKpiSummary>(() => {
    const averageAttendance = filteredRows.length
      ? filteredRows.reduce((total, item) => total + item.percentage, 0) / filteredRows.length
      : 0;

    return {
      averageAttendance,
      present: filteredRows.reduce((total, item) => total + item.attendanceDays, 0),
      permission: getNullableTotal(filteredRows.map((item) => item.permissionDays)),
      sick: getNullableTotal(filteredRows.map((item) => item.sickDays)),
      alpha: getNullableTotal(filteredRows.map((item) => item.alphaDays)),
    };
  }, [filteredRows]);

  const followUpRows = useMemo(
    () => filteredRows.filter((item) => item.needsFollowUp).slice(0, 4),
    [filteredRows],
  );

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));

  const paginatedRows = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredRows.slice(startIndex, startIndex + pageSize);
  }, [currentPage, filteredRows]);

  useEffect(() => {
    setCurrentPage(1);
  }, [appliedFilters, attendanceRows.length]);


  const handleResetFilter = () => {
    const resetFilters = defaultFilters();

    setFilters(resetFilters);
    setAppliedFilters(resetFilters);
    setSelectedRow(null);
    setCurrentPage(1);
  };

  const handleOpenAttendanceModule = (item?: AttendanceMonitoringRow) => {
    if (item) {
      toast.info(
        "Buka detail kehadiran",
        `Rekap ${item.employeeName} dapat ditinjau melalui modul penilaian kehadiran existing.`,
      );
    }

    navigate("/employee-management/attendance-assessment");
  };

  const handleOpenDailyActivity = (item: AttendanceMonitoringRow) => {
    toast.info(
      "Buka aktivitas harian",
      `Aktivitas harian ${item.employeeName} tetap memakai modul operasional dan logbook existing.`,
    );
    navigate("/kinerja/operasional");
  };

  const isInitialLoading = isLoading && !attendanceRecords.length;

  if (isInitialLoading) {
    return (
      <PageState
        variant="loading"
        title="Memuat Monitoring Kehadiran & Aktivitas"
        description="Sedang menyiapkan data rekap kehadiran, tim kerja, dan aktivitas harian."
      />
    );
  }

  return (
    <div className="page-stack kinerja-page monitoring-attendance-page monitoring-attendance-dashboard">
      <header className="monitoring-attendance-hero">
        <div>
          <nav className="monitoring-attendance-breadcrumb" aria-label="Breadcrumb kehadiran dan aktivitas">
            <span>Monitoring Terpadu</span>
            <span>›</span>
            <strong>Kehadiran & Aktivitas</strong>
          </nav>
          <h3>Monitoring Kehadiran & Aktivitas</h3>
          <p>
            Pantau kedisiplinan, skor kehadiran, dan indikator tindak lanjut aktivitas harian pegawai pada periode aktif.
          </p>
        </div>
        <span className="monitoring-scope-badge">Tahun {currentYear}</span>
      </header>

      <section className="panel monitoring-attendance-filter-card" aria-label="Filter monitoring kehadiran dan aktivitas">
        <div className="monitoring-attendance-filter-grid">
          {!hidePeriodControls ? (
            <label>
              <span>Periode</span>
              <input
                type="month"
                onClick={openNativeDateInputPicker}
                value={filters.period}
                onChange={(event) => setFilters((current) => ({ ...current, period: event.target.value }))}
              />
            </label>
          ) : null}

          <label>
            <span>Pegawai</span>
            <select
              value={filters.employeeId}
              onChange={(event) => setFilters((current) => ({ ...current, employeeId: Number(event.target.value) }))}
            >
              <option value={0}>Seluruh Pegawai</option>
              {lookups.employees.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Tim</span>
            <select
              value={filters.teamId}
              onChange={(event) => setFilters((current) => ({ ...current, teamId: Number(event.target.value) }))}
            >
              <option value={0}>Seluruh Tim</option>
              {teams.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.teamName}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Status kehadiran</span>
            <select
              value={filters.category}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  category: event.target.value as AttendanceMonitoringFilters["category"],
                }))
              }
            >
              <option value="semua">Semua Status</option>
              <option value="sangat_baik">Sangat Baik</option>
              <option value="baik">Baik</option>
              <option value="cukup">Cukup</option>
              <option value="perlu_perhatian">Perlu Perhatian</option>
            </select>
          </label>

          <label className="monitoring-attendance-search-field">
            <span>Search</span>
            <input
              type="search"
              value={filters.keyword}
              placeholder="Cari pegawai, tim, jabatan, atau status"
              onChange={(event) => setFilters((current) => ({ ...current, keyword: event.target.value }))}
            />
          </label>
        </div>
      </section>

      <section className="monitoring-attendance-kpi-grid" aria-label="KPI monitoring kehadiran dan aktivitas">
        {[
          { key: "average", label: "Rata-rata Kehadiran", value: formatPercent(kpiSummary.averageAttendance), tone: "green" as const, icon: "%" },
          { key: "present", label: "Hadir", value: formatNumber(kpiSummary.present), tone: "blue" as const, icon: "✓" },
          { key: "permission", label: "Izin", value: formatNullableNumber(kpiSummary.permission), tone: "orange" as const, icon: "i" },
          { key: "sick", label: "Sakit", value: formatNullableNumber(kpiSummary.sick), tone: "orange" as const, icon: "+" },
          { key: "alpha", label: "Alpha", value: formatNullableNumber(kpiSummary.alpha), tone: "red" as const, icon: "!" }
        ].map((item) => (
          <MonitoringKpiCard
            key={item.key}
            className="monitoring-attendance-kpi-card"
            tone={item.tone}
            icon={item.icon}
            label={item.label}
            value={item.value}
          />
        ))}
      </section>

      {followUpRows.length ? (
        <section className="monitoring-attendance-followup-card" aria-label="Pegawai perlu tindak lanjut">
          <div>
            <span>Perlu Tindak Lanjut</span>
            <strong>{followUpRows.length} pegawai prioritas</strong>
          </div>
          <div className="monitoring-attendance-followup-list">
            {followUpRows.map((item) => (
              <button key={item.id} type="button" onClick={() => setSelectedRow(item)}>
                <strong>{item.employeeName}</strong>
                <span>{item.categoryLabel} · {item.totalInfractions} catatan disiplin</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="monitoring-logbook-table-card monitoring-attendance-table-card">
        <div className="monitoring-logbook-table-head monitoring-attendance-table-head">
          <div>
            <h3>Tabel Kehadiran</h3>
            <p>
              {filteredRows.length} pegawai ditemukan dari {attendanceRows.length} rekap kehadiran existing.
            </p>
          </div>
          <div className="monitoring-summary-pills" aria-label="Ringkasan status kehadiran">
            <span>
              Sangat Baik: <strong>{filteredRows.filter((item) => item.category === "sangat_baik").length}</strong>
            </span>
            <span>
              Baik: <strong>{filteredRows.filter((item) => item.category === "baik").length}</strong>
            </span>
            <span>
              Cukup: <strong>{filteredRows.filter((item) => item.category === "cukup").length}</strong>
            </span>
            <span>
              Perlu Perhatian: <strong>{filteredRows.filter((item) => item.category === "perlu_perhatian").length}</strong>
            </span>
          </div>
        </div>

        {errorMessage ? (
          <div className="monitoring-attendance-alert">
            <strong>Data kehadiran gagal dimuat.</strong>
            <span>{errorMessage}</span>
            <button type="button" className="button-secondary" onClick={() => void loadData()}>
              Coba Lagi
            </button>
          </div>
        ) : null}

        {activityWarningMessage ? (
          <div className="monitoring-attendance-soft-alert">
            <strong>Catatan aktivitas harian</strong>
            <span>{activityWarningMessage}</span>
          </div>
        ) : null}

        <div className="monitoring-logbook-table-wrap monitoring-attendance-table-wrap">
          <table className="monitoring-logbook-modern-table monitoring-attendance-modern-table">
            <thead>
              <tr>
                <th>Pegawai</th>
                <th>Hadir</th>
                <th>Izin</th>
                <th>Sakit</th>
                <th>Alpha</th>
                <th>Persentase</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.length ? (
                paginatedRows.map((item) => {
                  const progressStyle = {
                    "--attendance-progress-width": `${clampPercentage(item.percentage)}%`,
                  } as CSSProperties;

                  return (
                    <tr key={item.id} className={item.needsFollowUp ? "needs-followup" : undefined}>
                      <td className="monitoring-attendance-employee-cell">
                        <strong>{item.employeeName}</strong>
                        <span>{item.teamName}</span>
                        <small>{item.position}</small>
                        {item.needsFollowUp ? <em>Perlu tindak lanjut</em> : null}
                      </td>
                      <td>{formatNumber(item.attendanceDays)}</td>
                      <td>{formatNullableNumber(item.permissionDays)}</td>
                      <td>{formatNullableNumber(item.sickDays)}</td>
                      <td>{formatNullableNumber(item.alphaDays)}</td>
                      <td>
                        <div className={`monitoring-attendance-progress ${item.tone}`} style={progressStyle}>
                          <div>
                            <strong>{formatPercent(item.percentage)}</strong>
                          </div>
                          <span>
                            <i />
                          </span>
                        </div>
                      </td>
                      <td>
                        <MonitoringStatusBadge className="monitoring-attendance-status-badge" tone={item.tone}>
                          {item.categoryLabel}
                        </MonitoringStatusBadge>
                      </td>
                      <td>
                        <div className="monitoring-attendance-actions">
                          <MonitoringIconButton icon="👁" label={`Lihat detail kehadiran ${item.employeeName}`} title="Lihat detail" onClick={() => setSelectedRow(item)} />
                          <MonitoringIconButton icon="◷" label={`Lihat aktivitas harian ${item.employeeName}`} title="Lihat aktivitas harian" onClick={() => handleOpenDailyActivity(item)} />
                          <MonitoringIconButton icon="↗" label={`Tindak lanjut kehadiran ${item.employeeName}`} title="Tindak lanjut" onClick={() => handleOpenAttendanceModule(item)} />
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8}>
                    {isLoading ? (
                      <MonitoringLoadingState
                        title="Memuat kehadiran"
                        message="Sedang mengambil rekap kehadiran dan aktivitas harian."
                      />
                    ) : (
                      <MonitoringEmptyState
                        icon="◫"
                        title="Rekap kehadiran tidak ditemukan"
                        message="Tidak ada rekap kehadiran pada filter aktif."
                      />
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="monitoring-logbook-pagination monitoring-attendance-pagination" aria-label="Pagination kehadiran dan aktivitas">
          <span>
            Halaman <strong>{currentPage}</strong> dari <strong>{totalPages}</strong>
          </span>
          <div>
            <button
              type="button"
              className="button-secondary"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            >
              Sebelumnya
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
            >
              Berikutnya
            </button>
          </div>
        </div>
      </section>

      <FormModal
        open={Boolean(selectedRow)}
        title="Detail Kehadiran & Aktivitas Pegawai"
        description="Rekap kehadiran, status, catatan disiplin, dan indikator tindak lanjut pegawai."
        onClose={() => setSelectedRow(null)}
        size="lg"
        actions={<button type="button" className="button-primary" onClick={() => setSelectedRow(null)}>Tutup</button>}
      >
        {selectedRow ? (
          <div className="monitoring-detail-content">
            <div className="monitoring-logbook-daily-summary">
              <strong>{selectedRow.employeeName}</strong>
              <span>{selectedRow.teamName} · {formatPercent(selectedRow.percentage)} · {selectedRow.categoryLabel}.</span>
            </div>
            <div className="monitoring-attendance-detail-grid">
              <span>Pegawai</span>
              <strong>{selectedRow.employeeName}</strong>
              <span>Tim</span>
              <strong>{selectedRow.teamName}</strong>
              <span>Hadir</span>
              <strong>{formatNumber(selectedRow.attendanceDays)} hari</strong>
              <span>Izin</span>
              <strong>{formatNullableNumber(selectedRow.permissionDays)}</strong>
              <span>Sakit</span>
              <strong>{formatNullableNumber(selectedRow.sickDays)}</strong>
              <span>Alpha</span>
              <strong>{formatNullableNumber(selectedRow.alphaDays)}</strong>
              <span>Persentase</span>
              <strong>{formatPercent(selectedRow.percentage)}</strong>
              <span>Status</span>
              <strong>{selectedRow.categoryLabel}</strong>
              <span>Catatan disiplin</span>
              <strong>{selectedRow.totalInfractions} catatan</strong>
              <span>Kode peringatan</span>
              <strong>{selectedRow.warningCode || "-"}</strong>
            </div>
            <p className="monitoring-attendance-data-note">
              Kolom Izin, Sakit, dan Alpha akan menampilkan angka saat sumber data absensi menyediakan field tersebut. Saat ini dashboard tidak membuat nilai pengganti.
            </p>
          </div>
        ) : null}
      </FormModal>
    </div>
  );
};
