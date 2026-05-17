import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { fetchEmployees } from "@/features/employees/api/employeeApi";
import {
  createEvaluation,
  fetchEvaluations,
  updateEvaluation
} from "@/features/evaluations/api/evaluationApi";
import { Badge } from "@/shared/components/Badge";
import { DataTable } from "@/shared/components/DataTable";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { FormModal } from "@/shared/components/FormModal";
import { EvaluationForm } from "@/features/evaluations/components/EvaluationForm";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { Employee, Evaluation, EvaluationPayload } from "@/shared/types";
import { formatDate, formatNumber } from "@/shared/utils/format";
import { buildAssessableEmployeeIdSet, excludeStudyAssignmentEmployees } from "@/shared/utils/employeeFilters";
import "@/shared/styles/employee-management-insights.css";
import "@/features/evaluations/styles/priority4-evaluation.css";

const monthOptions = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember"
];

const getCurrentMonth = () => new Date().getMonth() + 1;
const getCurrentYear = () => new Date().getFullYear();

const getPerformanceLabel = (score: number) => {
  if (score >= 99) return "Diatas Ekspektasi";
  if (score >= 80) return "Sesuai Ekspektasi";
  return "Dibawah Ekspektasi";
};

const getScoreTone = (score: number): "neutral" | "success" | "danger" => {
  if (score >= 99) return "success";
  if (score >= 80) return "neutral";
  return "danger";
};

const currentYear = getCurrentYear();
const yearOptions = [currentYear - 1, currentYear, currentYear + 1];
const evaluationAdminRoles = ["super_admin", "admin", "admin_satker", "kasubbag_umum"];

const getPeriodLabel = (year: number, month: number) => `${monthOptions[month - 1]} ${year}`;

const getFilterMonthLabel = (month: number | "all") => {
  if (month === "all") return "Seluruh Bulan";
  return monthOptions[month - 1] || `Bulan ${month}`;
};

export const EvaluationsPage = () => {
  const { user } = useAuth();
  const isUserRole = user?.role === "pegawai";
  const canManageEvaluationActions = Boolean(user?.role && evaluationAdminRoles.includes(user.role));
  const canOpenHistory = canManageEvaluationActions;
  const canViewAllEvaluationRecap = canManageEvaluationActions;
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [openForm, setOpenForm] = useState(false);
  const [openHistory, setOpenHistory] = useState(false);
  const [editingEvaluation, setEditingEvaluation] = useState<Evaluation | null>(null);
  const [filterYear, setFilterYear] = useState(currentYear);
  const [filterMonth, setFilterMonth] = useState<number | "all">("all");
  const [filterEmployeeId, setFilterEmployeeId] = useState<number | "all">("all");
  const [draftYear, setDraftYear] = useState(currentYear);
  const [draftMonth, setDraftMonth] = useState<number | "all">("all");
  const [draftEmployeeId, setDraftEmployeeId] = useState<number | "all">("all");

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    setFilterYear(draftYear);
    setFilterMonth(draftMonth);
    setFilterEmployeeId(isUserRole ? "all" : draftEmployeeId);
  }, [draftEmployeeId, draftMonth, draftYear, isUserRole]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");

      const [employeeData, evaluationData] = await Promise.all([
        fetchEmployees(),
        fetchEvaluations()
      ]);

      const visibleEmployees = excludeStudyAssignmentEmployees(
        Array.isArray(employeeData) ? employeeData : []
      );
      const assessableEmployeeIds = buildAssessableEmployeeIdSet(visibleEmployees);
      const visibleEvaluations = (Array.isArray(evaluationData) ? evaluationData : []).filter(
        (evaluation) => assessableEmployeeIds.has(Number(evaluation.employeeId))
      );

      setEmployees(visibleEmployees);
      setEvaluations(visibleEvaluations);
    } catch (error: any) {
      console.error(error);
      setEmployees([]);
      setEvaluations([]);
      setErrorMessage(
        error?.response?.data?.message || "Data penilaian belum dapat dimuat sepenuhnya."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (payload: EvaluationPayload) => {
    try {
      setIsSubmitting(true);
      setErrorMessage("");

      if (editingEvaluation) {
        await updateEvaluation(editingEvaluation.id, payload);
      } else {
        await createEvaluation(payload);
      }

      setOpenForm(false);
      setEditingEvaluation(null);
      await loadData();
    } catch (error: any) {
      setErrorMessage(
        error?.response?.data?.message || "Penilaian SKP belum dapat disimpan sepenuhnya."
      );
      throw error;
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeFilterEmployee = useMemo(
    () => employees.find((item) => item.id === Number(filterEmployeeId)) || null,
    [employees, filterEmployeeId]
  );

  const inputPeriod = useMemo(
    () => ({
      year: filterYear,
      month: filterMonth === "all" ? getCurrentMonth() : Number(filterMonth)
    }),
    [filterMonth, filterYear]
  );

  const activePeriodLabel = getPeriodLabel(inputPeriod.year, inputPeriod.month);

  const filterBadgeLabel = useMemo(
    () => `${getFilterMonthLabel(filterMonth)} · ${filterYear}`,
    [filterMonth, filterYear]
  );

  const filterSummaryLabel = useMemo(() => {
    const monthText =
      filterMonth === "all" ? "seluruh bulan" : getFilterMonthLabel(filterMonth).toLowerCase();
    const employeeText = activeFilterEmployee?.fullName || "seluruh pegawai";
    return `Menampilkan data tahun ${filterYear} · ${monthText} · ${employeeText}.`;
  }, [activeFilterEmployee, filterMonth, filterYear]);

  const filteredEvaluations = useMemo(() => {
    return evaluations.filter((evaluation) => {
      const matchesYear = evaluation.evaluationYear === filterYear;
      const matchesMonth =
        filterMonth === "all" || evaluation.evaluationMonth === Number(filterMonth);
      const matchesEmployee =
        filterEmployeeId === "all" || evaluation.employeeId === Number(filterEmployeeId);

      return matchesYear && matchesMonth && matchesEmployee;
    });
  }, [evaluations, filterEmployeeId, filterMonth, filterYear]);

  const periodScopedEvaluations = useMemo(() => {
    return evaluations.filter(
      (item) =>
        item.evaluationYear === inputPeriod.year && item.evaluationMonth === inputPeriod.month
    );
  }, [evaluations, inputPeriod.month, inputPeriod.year]);

  const employeeIdsEvaluatedInActivePeriod = useMemo(
    () => new Set(periodScopedEvaluations.map((item) => item.employeeId)),
    [periodScopedEvaluations]
  );

  const availableEmployeesInActivePeriod = useMemo(
    () => employees.filter((employee) => !employeeIdsEvaluatedInActivePeriod.has(employee.id)),
    [employeeIdsEvaluatedInActivePeriod, employees]
  );

  const averageScore = useMemo(() => {
    if (!filteredEvaluations.length) return 0;
    const total = filteredEvaluations.reduce(
      (sum, item) => sum + Number(item.performanceAchievement || 0),
      0
    );
    return Number((total / filteredEvaluations.length).toFixed(2));
  }, [filteredEvaluations]);

  const myFilteredEvaluations = useMemo(() => {
    if (!user) return [] as Evaluation[];

    return evaluations.filter((item) => {
      const matchesYear = item.evaluationYear === filterYear;
      const matchesMonth = filterMonth === "all" || item.evaluationMonth === Number(filterMonth);

      return item.employeeId === user.employeeId && matchesYear && matchesMonth;
    });
  }, [evaluations, filterMonth, filterYear, user]);

  const myAverageScore = useMemo(() => {
    if (!myFilteredEvaluations.length) return 0;

    const total = myFilteredEvaluations.reduce(
      (sum, item) => sum + Number(item.performanceAchievement || 0),
      0
    );

    return Number((total / myFilteredEvaluations.length).toFixed(2));
  }, [myFilteredEvaluations]);

  const myScoreSummary = useMemo(() => {
    const emptySummary = {
      valueText: "-",
      badgeTone: "neutral" as const,
      cardToneClass: "empty",
      statusText: "Belum dinilai",
      caption:
        filterMonth === "all"
          ? `Belum ada nilai CKP pada ${filterYear}.`
          : `Belum ada nilai CKP pada ${getPeriodLabel(filterYear, Number(filterMonth))}.`
    };

    if (!myFilteredEvaluations.length) {
      return emptySummary;
    }

    if (filterMonth === "all") {
      const average = Number(
        (
          myFilteredEvaluations.reduce(
            (sum, item) => sum + Number(item.performanceAchievement || 0),
            0
          ) / myFilteredEvaluations.length
        ).toFixed(2)
      );

      return {
        valueText: formatNumber(average),
        badgeTone: getScoreTone(average),
        cardToneClass: getScoreTone(average),
        statusText: getPerformanceLabel(average),
        caption: `Rata-rata CKP tahun ${filterYear} dari ${myFilteredEvaluations.length} periode penilaian.`
      };
    }

    const selectedEvaluation = myFilteredEvaluations
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

    const score = Number(selectedEvaluation?.performanceAchievement || 0);

    return {
      valueText: formatNumber(score),
      badgeTone: getScoreTone(score),
      cardToneClass: getScoreTone(score),
      statusText: getPerformanceLabel(score),
      caption: `Nilai CKP pada ${getPeriodLabel(filterYear, Number(filterMonth))}.`
    };
  }, [filterMonth, filterYear, myFilteredEvaluations]);

  const recapEvaluations = useMemo(() => {
    const source = canViewAllEvaluationRecap ? filteredEvaluations : myFilteredEvaluations;

    return source
      .slice()
      .sort((a, b) => {
        if (b.evaluationYear !== a.evaluationYear) return b.evaluationYear - a.evaluationYear;
        if (b.evaluationMonth !== a.evaluationMonth) return b.evaluationMonth - a.evaluationMonth;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [canViewAllEvaluationRecap, filteredEvaluations, myFilteredEvaluations]);

  const recapHeaders = canViewAllEvaluationRecap
    ? ["Pegawai", "Periode", "CKP", "Predikat", "Tanggal Input", ...(canManageEvaluationActions ? ["Aksi"] : [])]
    : ["Periode", "CKP", "Predikat", "Tanggal Input"];
  const recapTitle = canViewAllEvaluationRecap ? "Rekap Nilai Pegawai" : "Riwayat Nilai Saya";
  const recapDescription = canViewAllEvaluationRecap
    ? "Menampilkan seluruh nilai CKP pegawai sesuai filter tahun, bulan, dan nama pegawai yang aktif."
    : "Menampilkan nilai CKP pegawai yang sedang login sesuai filter tahun dan bulan yang aktif.";
  const recapEmptyMessage = canViewAllEvaluationRecap
    ? "Belum ada rekap nilai pegawai."
    : "Belum ada riwayat nilai saya.";
  const recapEmptyDescription = canViewAllEvaluationRecap
    ? "Ubah filter periode atau nama pegawai, atau input SKP baru untuk menambah data rekap nilai."
    : "Ubah filter periode atau tunggu sampai ada penilaian CKP yang masuk untuk akun Anda.";

  const canEditEvaluation = (evaluation: Evaluation) => {
    if (!user) return false;
    if (["super_admin", "admin", "admin_satker", "kepala_satker", "kasubbag_umum", "ketua_tim", "pejabat_penilai", "reviewer"].includes(user.role)) {
      return true;
    }

    return evaluation.evaluatorName === user.fullName;
  };

  const handleOpenCreate = () => {
    setEditingEvaluation(null);
    setOpenForm(true);
  };

  const handleOpenEdit = (evaluation: Evaluation) => {
    setEditingEvaluation(evaluation);
    setOpenForm(true);
  };

  const handleCloseForm = () => {
    if (isSubmitting) {
      return;
    }

    setOpenForm(false);
    setEditingEvaluation(null);
  };

  const handleOpenHistory = () => {
    setOpenHistory(true);
  };

  const handleCloseHistory = () => {
    setOpenHistory(false);
  };

  const modalDescription = editingEvaluation
    ? `Perbarui nilai CKP ${editingEvaluation.employeeName} untuk ${monthOptions[editingEvaluation.evaluationMonth - 1]} ${editingEvaluation.evaluationYear}.`
    : `Input SKP untuk ${activePeriodLabel}. Pegawai yang sudah dinilai pada periode ini otomatis disembunyikan dari daftar.`;

  return (
    <div className="page-stack">
      <SectionHeader
        title="Penilaian Kinerja"
        description="Kelola penilaian kinerja bulanan pegawai berdasarkan periode aktif dengan alur input yang ringkas."
        badge="SKP Bulanan"
        meta="Setiap pegawai hanya dapat dinilai satu kali pada periode yang sama, dan penilai mengikuti akun login yang aktif."
      />

      {errorMessage ? (
        <InlineNotice
          tone="danger"
          title="Data penilaian belum dapat dimuat"
          actionLabel="Muat ulang"
          onAction={() => void loadData()}
        >
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="hero-panel evaluation-hero">
        <div className="hero-copy">
          <span className="hero-eyebrow">Input SKP bulanan</span>
          <h2>Penilaian kini lebih ringkas dan fokus pada capaian kinerja pegawai</h2>
          <p>
            Gunakan filter tahun, bulan, dan nama pegawai untuk meninjau data. Form input SKP hanya menampilkan pegawai yang belum dinilai pada periode aktif.
          </p>
        </div>
      </div>

      <div className={`stats-grid ${isUserRole ? "evaluation-stats-grid-user" : "evaluation-stats-grid-main"}`}>
        {isUserRole ? (
          <>
            <StatsCard
              title="Periode Filter"
              value={filterMonth === "all" ? String(filterYear) : activePeriodLabel}
              caption="Periode yang dipakai untuk menampilkan nilai CKP saya"
            />
            <StatsCard
              title="Rata-rata CKP"
              value={myFilteredEvaluations.length ? formatNumber(myAverageScore) : "-"}
              caption="Rata-rata nilai capaian kinerja saya sesuai filter"
            />
            <div className={`stats-card personal-score-card personal-score-card-${myScoreSummary.cardToneClass}`}>
              <span className="stats-label">Nilai Saya</span>
              <strong>{myScoreSummary.valueText}</strong>
              <small>{myScoreSummary.caption}</small>
              <div className="personal-score-footer">
                <Badge text={myScoreSummary.statusText} tone={myScoreSummary.badgeTone} />
              </div>
            </div>
          </>
        ) : (
          <>
            <StatsCard
              title="Total Penilaian"
              value={filteredEvaluations.length}
              caption={filterMonth === "all" ? `Jumlah seluruh penilaian SKP pada ${filterYear}` : `Jumlah penilaian pada ${activePeriodLabel}`}
            />
            <StatsCard
              title="Pegawai Dinilai"
              value={new Set(filteredEvaluations.map((item) => item.employeeId)).size}
              caption="Pegawai yang sudah muncul pada hasil filter"
            />
            <StatsCard
              title="Rata-rata CKP"
              value={formatNumber(averageScore)}
              caption="Rata-rata nilai capaian kinerja pegawai"
            />
            <StatsCard
              title="Pegawai Tersedia"
              value={availableEmployeesInActivePeriod.length}
              caption={`Pegawai yang belum dinilai pada ${activePeriodLabel}`}
            />
            <div className={`stats-card personal-score-card personal-score-card-${myScoreSummary.cardToneClass}`}>
              <span className="stats-label">Nilai Saya</span>
              <strong>{myScoreSummary.valueText}</strong>
              <small>{myScoreSummary.caption}</small>
              <div className="personal-score-footer">
                <Badge text={myScoreSummary.statusText} tone={myScoreSummary.badgeTone} />
              </div>
            </div>
          </>
        )}
      </div>

      <div className="panel evaluation-filter-block">
        {!isUserRole ? (
          <div className="panel-heading compact panel-heading-split">
            <div>
              <h3>Filter Penilaian Kinerja</h3>
              <p>
                Atur periode dan pegawai. Filter diterapkan otomatis, sementara aksi input dan riwayat tersedia di sisi kanan.
              </p>
            </div>
            <Badge text={filterBadgeLabel} tone="neutral" />
          </div>
        ) : null}

        <div
          className={`filter-toolbar evaluation-filter-toolbar evaluation-filter-toolbar-clean ${
            isUserRole ? "evaluation-filter-toolbar-user" : ""
          }`}
        >
          <label>
            <span>Tahun</span>
            <select
              value={draftYear}
              onChange={(event) => setDraftYear(Number(event.target.value))}
            >
              {yearOptions.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Bulan</span>
            <select
              value={draftMonth}
              onChange={(event) => {
                const value = event.target.value;
                setDraftMonth(value === "all" ? "all" : Number(value));
              }}
            >
              <option value="all">Seluruh Bulan</option>
              {monthOptions.map((month, index) => (
                <option key={month} value={index + 1}>
                  {month}
                </option>
              ))}
            </select>
          </label>

          {!isUserRole ? (
            <label>
              <span>Nama Pegawai</span>
              <select
                value={draftEmployeeId}
                onChange={(event) => {
                  const value = event.target.value;
                  setDraftEmployeeId(value === "all" ? "all" : Number(value));
                }}
              >
                <option value="all">Seluruh Pegawai</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.fullName}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <div className="evaluation-filter-actions employee-filter-actions evaluation-filter-actions-clean">
            {!isUserRole ? (
              <>
                <button
                  type="button"
                  className="button-primary evaluation-input-button"
                  onClick={handleOpenCreate}
                >
                  Input SKP
                </button>

                {canOpenHistory ? (
                  <button
                    type="button"
                    className="button-secondary evaluation-history-button"
                    onClick={handleOpenHistory}
                  >
                    Riwayat
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        </div>

        {!isUserRole ? (
          <div className="summary-banner evaluation-filter-banner">
            <span>{filterSummaryLabel}</span>
            <strong>
              {filteredEvaluations.length} data · {new Set(filteredEvaluations.map((item) => item.employeeId)).size} pegawai
            </strong>
          </div>
        ) : null}
      </div>

      <div className="panel evaluation-my-history-block">
        <div className="panel-heading compact panel-heading-split">
          <div>
            <h3>{recapTitle}</h3>
            <p>{recapDescription}</p>
          </div>
          <Badge text={`${recapEvaluations.length} data`} tone="neutral" />
        </div>

        <DataTable
          headers={recapHeaders}
          isLoading={isLoading}
          emptyMessage={recapEmptyMessage}
          emptyDescription={recapEmptyDescription}
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
          stickyHeader
        >
          {recapEvaluations.length ? (
            recapEvaluations.map((evaluation) => (
              <tr key={`recap-${evaluation.id}`}>
                {canViewAllEvaluationRecap ? (
                  <td>
                    <strong>{evaluation.employeeName}</strong>
                    <div className="muted-text">{evaluation.nip}</div>
                  </td>
                ) : null}
                <td>
                  {monthOptions[evaluation.evaluationMonth - 1]} {evaluation.evaluationYear}
                </td>
                <td>{formatNumber(evaluation.performanceAchievement)}</td>
                <td>
                  <Badge
                    text={getPerformanceLabel(evaluation.performanceAchievement)}
                    tone={getScoreTone(evaluation.performanceAchievement)}
                  />
                </td>
                <td>{formatDate(evaluation.createdAt)}</td>
                {canManageEvaluationActions ? (
                  <td>
                    {canEditEvaluation(evaluation) ? (
                      <ActionDropdown
                        items={[
                          {
                            label: "Edit Penilaian Kinerja",
                            icon: "✎",
                            tone: "primary",
                            onClick: () => handleOpenEdit(evaluation)
                          }
                        ]}
                      />
                    ) : (
                      <span className="muted-text">-</span>
                    )}
                  </td>
                ) : null}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={canViewAllEvaluationRecap ? recapHeaders.length : 4} className="empty-state-cell">
                {canViewAllEvaluationRecap
                  ? "Belum ada nilai CKP pegawai yang sesuai dengan filter."
                  : "Belum ada nilai CKP saya yang sesuai dengan filter."}
              </td>
            </tr>
          )}
        </DataTable>
      </div>

      {canOpenHistory ? (
        <FormModal
          open={openHistory}
          title="Riwayat Penilaian Kinerja"
          description={`Data riwayat penilaian kinerja sesuai filter ${filterBadgeLabel}${activeFilterEmployee ? ` · ${activeFilterEmployee.fullName}` : ""}.`}
          onClose={handleCloseHistory}
          size="xl"
        >
          <div className="evaluation-history-modal">
            <div className="evaluation-history-meta">
              <Badge text={`${filteredEvaluations.length} data`} tone="neutral" />
            </div>

            <DataTable
              headers={["Pegawai", "Periode", "Penilai", "CKP", "Predikat", "Tanggal", "Aksi"]}
              isLoading={isLoading}
              emptyMessage="Belum ada data penilaian kinerja pegawai."
              emptyDescription="Coba ubah filter periode atau nama pegawai, atau input SKP baru untuk menambah data."
              errorMessage={errorMessage}
              onRetry={() => void loadData()}
              stickyHeader
            >
              {filteredEvaluations.length ? (
                filteredEvaluations.map((evaluation) => (
                  <tr key={evaluation.id}>
                    <td>
                      <strong>{evaluation.employeeName}</strong>
                      <div className="muted-text">{evaluation.nip}</div>
                    </td>
                    <td>
                      {monthOptions[evaluation.evaluationMonth - 1]} {evaluation.evaluationYear}
                    </td>
                    <td>{evaluation.evaluatorName}</td>
                    <td>{formatNumber(evaluation.performanceAchievement)}</td>
                    <td>
                      <Badge
                        text={getPerformanceLabel(evaluation.performanceAchievement)}
                        tone={getScoreTone(evaluation.performanceAchievement)}
                      />
                    </td>
                    <td>{formatDate(evaluation.createdAt)}</td>
                    <td>
                      {canEditEvaluation(evaluation) ? (
                        <ActionDropdown
                          items={[
                            {
                              label: "Edit Penilaian Kinerja",
                              icon: "✎",
                              tone: "primary",
                              onClick: () => {
                                handleCloseHistory();
                                handleOpenEdit(evaluation);
                              }
                            }
                          ]}
                        />
                      ) : (
                        <span className="muted-text">-</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="empty-state-cell">
                    Belum ada penilaian kinerja yang sesuai dengan filter.
                  </td>
                </tr>
              )}
            </DataTable>
          </div>
        </FormModal>
      ) : null}

      <FormModal
        open={openForm}
        title={editingEvaluation ? "Edit Penilaian Kinerja" : "Input Nilai Kinerja"}
        description={modalDescription}
        onClose={handleCloseForm}
        isBlocking={isSubmitting}
        size="lg"
      >
        <EvaluationForm
          employees={employees}
          currentEvaluatorName={user?.fullName || ""}
          existingEvaluations={evaluations}
          initialValue={editingEvaluation}
          preferredPeriod={
            editingEvaluation
              ? null
              : {
                  evaluationYear: inputPeriod.year,
                  evaluationMonth: inputPeriod.month
                }
          }
          onSubmit={handleSubmit}
          onCancel={handleCloseForm}
          isSubmitting={isSubmitting}
        />
      </FormModal>
    </div>
  );
};
