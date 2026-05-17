import { FormEvent, useEffect, useMemo, useState } from "react";
import { Employee, Evaluation, EvaluationPayload } from "@/shared/types";

type EvaluationFormProps = {
  employees: Employee[];
  currentEvaluatorName: string;
  onSubmit: (payload: EvaluationPayload) => Promise<void>;
  onCancel: () => void;
  existingEvaluations: Evaluation[];
  initialValue?: Evaluation | null;
  preferredPeriod?: {
    evaluationYear: number;
    evaluationMonth: number;
  } | null;
  isSubmitting?: boolean;
};

const now = new Date();
const defaultYear = now.getFullYear();
const defaultMonth = now.getMonth() + 1;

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

const createInitialState = (
  initialValue?: Evaluation | null,
  preferredPeriod?: { evaluationYear: number; evaluationMonth: number } | null
): EvaluationPayload => ({
  employeeId: initialValue?.employeeId || 0,
  evaluationYear: initialValue?.evaluationYear || preferredPeriod?.evaluationYear || defaultYear,
  evaluationMonth: initialValue?.evaluationMonth || preferredPeriod?.evaluationMonth || defaultMonth,
  performanceAchievement: initialValue?.performanceAchievement || 0,
  note: initialValue?.note || ""
});

const parsePerformanceAchievement = (value: string) => {
  const normalized = value.trim().replace(",", ".");
  if (!normalized) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return parsed;
};

export const EvaluationForm = ({
  employees,
  onSubmit,
  onCancel,
  existingEvaluations,
  initialValue,
  preferredPeriod = null,
  isSubmitting = false
}: EvaluationFormProps) => {
  const [form, setForm] = useState<EvaluationPayload>(() => createInitialState(initialValue, preferredPeriod));
  const [performanceAchievementText, setPerformanceAchievementText] = useState(
    initialValue?.performanceAchievement !== undefined && initialValue?.performanceAchievement !== null
      ? String(initialValue.performanceAchievement)
      : ""
  );
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    const nextState = createInitialState(initialValue, preferredPeriod);
    setForm(nextState);
    setPerformanceAchievementText(
      initialValue?.performanceAchievement !== undefined && initialValue?.performanceAchievement !== null
        ? String(initialValue.performanceAchievement)
        : ""
    );
    setLocalError("");
  }, [initialValue, preferredPeriod]);

  const parsedPerformanceAchievement = useMemo(
    () => parsePerformanceAchievement(performanceAchievementText),
    [performanceAchievementText]
  );

  const availableEmployees = useMemo(
    () =>
      employees.filter((employee) => {
        if (employee.id === initialValue?.employeeId) {
          return true;
        }

        return !existingEvaluations.some(
          (item) =>
            item.employeeId === employee.id &&
            item.evaluationYear === form.evaluationYear &&
            item.evaluationMonth === form.evaluationMonth &&
            item.id !== initialValue?.id
        );
      }),
    [employees, existingEvaluations, form.evaluationMonth, form.evaluationYear, initialValue?.employeeId, initialValue?.id]
  );

  useEffect(() => {
    if (!form.employeeId || initialValue?.employeeId === form.employeeId) {
      return;
    }

    const selectedStillAvailable = availableEmployees.some((item) => item.id === form.employeeId);
    if (!selectedStillAvailable) {
      setForm((prev) => ({
        ...prev,
        employeeId: 0
      }));
    }
  }, [availableEmployees, form.employeeId, initialValue?.employeeId]);

  const duplicateEvaluation = useMemo(
    () =>
      existingEvaluations.find(
        (item) =>
          item.employeeId === form.employeeId &&
          item.evaluationYear === form.evaluationYear &&
          item.evaluationMonth === form.evaluationMonth &&
          item.id !== initialValue?.id
      ) || null,
    [existingEvaluations, form.employeeId, form.evaluationMonth, form.evaluationYear, initialValue?.id]
  );

  const selectedEmployee = useMemo(
    () => employees.find((item) => item.id === form.employeeId) || null,
    [employees, form.employeeId]
  );

  const scorePreviewText = parsedPerformanceAchievement !== null
    ? parsedPerformanceAchievement.toFixed(2)
    : "-";

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (duplicateEvaluation) {
      return;
    }

    if (!form.employeeId) {
      setLocalError("Pilih pegawai yang akan dinilai terlebih dahulu.");
      return;
    }

    if (parsedPerformanceAchievement === null) {
      setLocalError("Nilai Capaian Kinerja Pegawai harus diisi dalam format angka teks, misalnya 87.5.");
      return;
    }

    if (parsedPerformanceAchievement < 0 || parsedPerformanceAchievement > 100) {
      setLocalError("Nilai Capaian Kinerja Pegawai harus berada pada rentang 0 sampai 100.");
      return;
    }

    setLocalError("");

    try {
      await onSubmit({
        ...form,
        performanceAchievement: parsedPerformanceAchievement,
        note: ""
      });
    } catch (_error) {
      // pesan error ditampilkan di halaman induk
    }
  };

  return (
    <form className="form-grid evaluation-popup-form" onSubmit={handleSubmit}>
      <div className="evaluation-preview-card">
        <div>
          <span>Input SKP Pegawai</span>
          <strong>Nilai CKP</strong>
          <p>Isi nilai capaian kinerja pegawai untuk periode yang dipilih.</p>
        </div>
        <div className="score-pill">
          <small>Preview CKP</small>
          <strong>{scorePreviewText}</strong>
        </div>
      </div>

      <div className="evaluation-form-grid">
        <label>
          <span>Pegawai yang dinilai</span>
          <select
            value={form.employeeId}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                employeeId: Number(event.target.value)
              }))
            }
            required
            disabled={isSubmitting}
          >
            <option value={0}>Pilih pegawai</option>
            {availableEmployees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.fullName} · {employee.nip}
              </option>
            ))}
          </select>
          <small className="field-helper">
            Pegawai yang sudah dinilai pada bulan yang sama otomatis disembunyikan dari daftar.
          </small>
        </label>

        <label>
          <span>Tahun penilaian</span>
          <input
            type="number"
            min={2020}
            max={2100}
            value={form.evaluationYear}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                evaluationYear: Number(event.target.value)
              }))
            }
            required
            disabled={isSubmitting}
          />
        </label>

        <label>
          <span>Bulan penilaian</span>
          <select
            value={form.evaluationMonth}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                evaluationMonth: Number(event.target.value)
              }))
            }
            required
            disabled={isSubmitting}
          >
            {monthOptions.map((label, index) => (
              <option key={label} value={index + 1}>
                {label}
              </option>
            ))}
          </select>
        </label>

      </div>

      {duplicateEvaluation ? (
        <div className="inline-warning">
          Pegawai <strong>{duplicateEvaluation.employeeName}</strong> sudah memiliki penilaian pada periode ini. Gunakan tombol edit pada riwayat penilaian.
        </div>
      ) : null}

      {localError ? <div className="inline-danger">{localError}</div> : null}

      <div className="score-field">
        <div className="score-field-head">
          <div>
            <strong>Capaian Kinerja Pegawai</strong>
            <p>
              {selectedEmployee
                ? `${selectedEmployee.fullName} · ${selectedEmployee.nip}`
                : "Pilih pegawai terlebih dahulu."}
            </p>
          </div>
          <strong>{scorePreviewText}</strong>
        </div>

        <input
          type="text"
          inputMode="decimal"
          className="score-text-input"
          value={performanceAchievementText}
          onChange={(event) => {
            setPerformanceAchievementText(event.target.value);
            setLocalError("");
          }}
          placeholder="Ketik nilai CKP, misalnya 87.5"
          required
          disabled={isSubmitting}
        />

        <p className="field-helper">
          Field CKP sekarang menggunakan input teks. Gunakan angka dalam bentuk teks, misalnya 80, 87.5, atau 92.
        </p>
      </div>

      <div className="form-actions">
        <button type="button" className="button-secondary" onClick={onCancel} disabled={isSubmitting}>
          Batal
        </button>
        <button
          type="submit"
          className="button-primary"
          disabled={isSubmitting || Boolean(duplicateEvaluation)}
        >
          {initialValue ? "Simpan Perubahan" : "Simpan Penilaian"}
        </button>
      </div>
    </form>
  );
};
