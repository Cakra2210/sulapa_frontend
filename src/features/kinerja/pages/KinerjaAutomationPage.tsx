import { useEffect, useState } from "react";
import { fetchKinerjaLookups } from "@/features/kinerja/api/kinerjaApi";
import {
  fetchKinerjaAutomationLogs,
  generateKinerjaIkiBulk,
  generateKinerjaOverdueNotifications,
  generateKinerjaPeriodicTargetsBulk,
  syncKinerjaEvaluatorMappings
} from "@/features/kinerja/api/kinerjaAutomationApi";
import {
  fetchKinerjaPolicies,
  generateKinerjaFinalEvaluations
} from "@/features/kinerja/api/kinerjaEvaluationApi";
import { fetchKinerjaPeriods } from "@/features/references/api/referenceApi";
import { DataTable } from "@/shared/components/DataTable";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaLookupOption, KinerjaPeriod } from "@/shared/types";
import { KinerjaPolicyRecord } from "@/shared/types/kinerjaEvaluation";
import { KinerjaAutomationLogRecord, KinerjaAutomationResult } from "@/shared/types/kinerjaAutomation";

const summarizeResult = (result: KinerjaAutomationResult | null) => {
  if (!result) return "Belum ada proses dijalankan pada sesi ini.";
  const parts: string[] = [];
  if (result.generated != null) parts.push(`generated ${result.generated}`);
  if (result.updated != null) parts.push(`updated ${result.updated}`);
  if (result.skipped != null) parts.push(`skipped ${result.skipped}`);
  if (result.generatedTargets != null) parts.push(`target ${result.generatedTargets}`);
  if (result.createdNotifications != null) parts.push(`notifikasi ${result.createdNotifications}`);
  if (result.processed != null) parts.push(`processed ${result.processed}`);
  return parts.length ? parts.join(" • ") : "Proses selesai tanpa ringkasan tambahan.";
};

export const KinerjaAutomationPage = () => {
  const toast = useToast();
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [teams, setTeams] = useState<KinerjaLookupOption[]>([]);
  const [employees, setEmployees] = useState<KinerjaLookupOption[]>([]);
  const [policies, setPolicies] = useState<KinerjaPolicyRecord[]>([]);
  const [logs, setLogs] = useState<KinerjaAutomationLogRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [busyAction, setBusyAction] = useState("");
  const [lastResult, setLastResult] = useState<KinerjaAutomationResult | null>(null);

  const [periodId, setPeriodId] = useState(0);
  const [teamId, setTeamId] = useState<number | null>(null);
  const [replaceManual, setReplaceManual] = useState(false);
  const [replaceIki, setReplaceIki] = useState(false);
  const [targetType, setTargetType] = useState<"bulanan" | "triwulan" | "semester">("bulanan");
  const [replaceTargets, setReplaceTargets] = useState(false);
  const [policyId, setPolicyId] = useState<number | null>(null);
  const [evaluatorId, setEvaluatorId] = useState<number | null>(null);
  const [evaluationDate, setEvaluationDate] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    void loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const [periodData, lookupData, policyData, logData] = await Promise.all([
        fetchKinerjaPeriods(),
        fetchKinerjaLookups(),
        fetchKinerjaPolicies(),
        fetchKinerjaAutomationLogs()
      ]);
      setPeriods(periodData);
      setTeams(lookupData?.teams || []);
      setEmployees(lookupData?.employees || []);
      setPolicies(policyData);
      setLogs(logData);
      const activePeriod = periodData.find((item) => item.status === "aktif") || periodData[0];
      if (activePeriod) {
        setPeriodId(activePeriod.id);
      }
      const activePolicy = policyData.find((item) => item.status === "aktif") || policyData[0];
      if (activePolicy) {
        setPolicyId(activePolicy.id);
      }
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error?.response?.data?.message || "Data otomatisasi belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  const refreshLogs = async () => {
    const logData = await fetchKinerjaAutomationLogs(periodId ? { periodeId: periodId } : {});
    setLogs(logData);
  };

  const runAction = async (code: string, executor: () => Promise<KinerjaAutomationResult>) => {
    if (!periodId) {
      toast.warning("Periode belum dipilih", "Pilih periode kinerja sebelum menjalankan otomatisasi.");
      return;
    }

    setBusyAction(code);
    try {
      const result = await executor();
      setLastResult(result);
      await refreshLogs();
      toast.success("Otomatisasi selesai", summarizeResult(result));
    } catch (error: any) {
      toast.error("Otomatisasi gagal", error?.response?.data?.message || "Proses belum dapat dijalankan.");
    } finally {
      setBusyAction("");
    }
  };

  const handleGenerateFinalEvaluations = async () => {
    if (!periodId) {
      toast.warning("Periode belum dipilih", "Pilih periode kinerja sebelum membuat draft evaluasi akhir.");
      return;
    }
    setBusyAction("generateFinalEvaluations");
    try {
      const response = await generateKinerjaFinalEvaluations({
        periodeId: periodId,
        policyId,
        evaluatorId,
        evaluationDate
      });
      const result = { processed: response?.data?.processed ?? 0 };
      setLastResult(result);
      toast.success("Draft evaluasi akhir dibuat", summarizeResult(result));
    } catch (error: any) {
      toast.error("Generate evaluasi akhir gagal", error?.response?.data?.message || "Draft evaluasi belum dapat dibuat.");
    } finally {
      setBusyAction("");
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Otomatisasi Kinerja"
        description="Jalankan sinkronisasi penilai, generate IKI massal, target periodik, notifikasi keterlambatan, dan draft evaluasi akhir dari satu layar kontrol."
        badge="Fase 7"
        meta="Fase ini mengurangi input manual dan menjaga konsistensi data antara perencanaan, operasional, monitoring, dan evaluasi."
      />

      {errorMessage ? (
        <InlineNotice tone="danger" title="Data otomatisasi belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadInitialData()}>
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="panel">
        <div className="panel-heading">
          <h3>Parameter Umum</h3>
          <p>Pilih periode, tim kerja, dan parameter yang akan dipakai pada proses otomatisasi.</p>
        </div>
        <div className="form-grid">
          <label>
            <span>Periode Kinerja</span>
            <select value={periodId} onChange={(event) => setPeriodId(Number(event.target.value))}>
              <option value="0">Pilih periode</option>
              {periods.map((period) => <option key={period.id} value={period.id}>{period.namaPeriode}</option>)}
            </select>
          </label>
          <label>
            <span>Tim Kerja</span>
            <select value={teamId ?? ""} onChange={(event) => setTeamId(event.target.value ? Number(event.target.value) : null)}>
              <option value="">Semua tim kerja</option>
              {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
            </select>
          </label>
          <label>
            <span>Kebijakan Penilaian</span>
            <select value={policyId ?? ""} onChange={(event) => setPolicyId(event.target.value ? Number(event.target.value) : null)}>
              <option value="">Pilih kebijakan</option>
              {policies.map((policy) => <option key={policy.id} value={policy.id}>{policy.policyName} ({policy.version})</option>)}
            </select>
          </label>
          <label>
            <span>Evaluator Draft Akhir</span>
            <select value={evaluatorId ?? ""} onChange={(event) => setEvaluatorId(event.target.value ? Number(event.target.value) : null)}>
              <option value="">Pilih evaluator</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
            </select>
          </label>
          <label>
            <span>Tanggal Evaluasi</span>
            <input type="date" value={evaluationDate} onChange={(event) => setEvaluationDate(event.target.value)} />
          </label>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stats-card"><span className="stats-label">Log otomatisasi</span><strong>{logs.length}</strong><small>Riwayat proses otomatisasi yang tersimpan.</small></div>
        <div className="stats-card"><span className="stats-label">Periode aktif</span><strong>{periods.filter((item) => item.status === "aktif").length}</strong><small>Jumlah periode yang masih aktif dipakai.</small></div>
        <div className="stats-card"><span className="stats-label">Hasil terakhir</span><strong>{lastResult ? "Selesai" : "Belum ada"}</strong><small>{summarizeResult(lastResult)}</small></div>
      </div>

      <div className="panel-grid panel-grid-two">
        <div className="panel">
          <div className="panel-heading">
            <h3>Sinkronisasi Penilai</h3>
            <p>Bentuk pemetaan penilai otomatis dari ketua tim kerja untuk anggota pada periode terpilih.</p>
          </div>
          <label className="checkbox-field"><input type="checkbox" checked={replaceManual} onChange={(event) => setReplaceManual(event.target.checked)} /> <span>Izinkan menimpa mapping manual</span></label>
          <div className="modal-actions-inline">
            <button className="button-primary" disabled={busyAction === "syncEvaluators"} onClick={() => void runAction("syncEvaluators", () => syncKinerjaEvaluatorMappings({ periodeId: periodId, timKerjaId: teamId, replaceManual }))}>
              {busyAction === "syncEvaluators" ? "Memproses..." : "Sinkronkan Penilai"}
            </button>
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <h3>Generate IKI Massal</h3>
            <p>Buat IKI pegawai dari indikator tim dan cascading aktif pada periode yang dipilih.</p>
          </div>
          <label className="checkbox-field"><input type="checkbox" checked={replaceIki} onChange={(event) => setReplaceIki(event.target.checked)} /> <span>Perbarui IKI yang sudah ada</span></label>
          <div className="modal-actions-inline">
            <button className="button-primary" disabled={busyAction === "generateIki"} onClick={() => void runAction("generateIki", () => generateKinerjaIkiBulk({ periodeId: periodId, timKerjaId: teamId, replaceExisting: replaceIki }))}>
              {busyAction === "generateIki" ? "Memproses..." : "Generate IKI"}
            </button>
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <h3>Generate Target Periodik</h3>
            <p>Pecah target IKI menjadi bulanan, triwulan, atau semester sesuai parameter otomatisasi.</p>
          </div>
          <div className="form-grid">
            <label>
              <span>Jenis Target Periodik</span>
              <select value={targetType} onChange={(event) => setTargetType(event.target.value as typeof targetType)}>
                <option value="bulanan">Bulanan</option>
                <option value="triwulan">Triwulan</option>
                <option value="semester">Semester</option>
              </select>
            </label>
          </div>
          <label className="checkbox-field"><input type="checkbox" checked={replaceTargets} onChange={(event) => setReplaceTargets(event.target.checked)} /> <span>Hapus target periodik lama sebelum generate ulang</span></label>
          <div className="modal-actions-inline">
            <button className="button-primary" disabled={busyAction === "generateTargets"} onClick={() => void runAction("generateTargets", () => generateKinerjaPeriodicTargetsBulk({ periodeId: periodId, targetType, replaceExisting: replaceTargets }))}>
              {busyAction === "generateTargets" ? "Memproses..." : "Generate Target Periodik"}
            </button>
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <h3>Generate Notifikasi Keterlambatan</h3>
            <p>Buat notifikasi otomatis untuk penugasan melewati tenggat dan target periodik yang belum dilaporkan.</p>
          </div>
          <div className="modal-actions-inline">
            <button className="button-primary" disabled={busyAction === "generateNotifications"} onClick={() => void runAction("generateNotifications", () => generateKinerjaOverdueNotifications({ periodeId: periodId }))}>
              {busyAction === "generateNotifications" ? "Memproses..." : "Generate Notifikasi"}
            </button>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Draft Evaluasi Akhir</h3>
          <p>Gunakan proses ini untuk membentuk draft evaluasi akhir dari data capaian dan kebijakan penilaian yang aktif.</p>
        </div>
        <div className="modal-actions-inline">
          <button className="button-primary" disabled={busyAction === "generateFinalEvaluations"} onClick={() => void handleGenerateFinalEvaluations()}>
            {busyAction === "generateFinalEvaluations" ? "Memproses..." : "Generate Draft Evaluasi Akhir"}
          </button>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Riwayat Otomatisasi</h3>
          <p>Tabel ini mencatat siapa menjalankan proses otomatisasi, parameter yang dipakai, dan hasil yang diperoleh.</p>
        </div>
        <DataTable
          headers={["Waktu", "Periode", "Proses", "Diproses Oleh", "Ringkasan Hasil"]}
          isLoading={isLoading}
          emptyMessage="Belum ada log otomatisasi."
          errorMessage={errorMessage}
          onRetry={() => void loadInitialData()}
        >
          {logs.map((log) => (
            <tr key={log.id}>
              <td>{log.processedAt || "-"}</td>
              <td>{log.periodeName || "-"}</td>
              <td>{log.processName}</td>
              <td>{log.processedByName || "-"}</td>
              <td>
                {typeof log.resultJson === "string"
                  ? log.resultJson
                  : JSON.stringify(log.resultJson || {})}
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
    </div>
  );
};
