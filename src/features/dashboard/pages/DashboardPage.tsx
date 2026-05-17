import { useEffect, useState } from "react";
import { fetchDashboard } from "@/features/dashboard/api/dashboardApi";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { DataTable } from "@/shared/components/DataTable";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { PageState } from "@/shared/components/PageState";
import { DashboardResponse } from "@/shared/types";
import { formatNumber, getScoreLabel } from "@/shared/utils/format";

export const DashboardPage = () => {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    void loadData();
  }, []);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchDashboard();
      setDashboard(data);
    } catch (error: any) {
      console.error(error);
      setDashboard({
        totals: {
          totalEmployees: 0,
          totalEvaluations: 0,
          averageScore: 0
        },
        topEmployees: [],
        departmentSummary: []
      });
      setErrorMessage(
        error?.response?.data?.message || "Dashboard belum dapat dimuat sepenuhnya."
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="page-stack">
        <SectionHeader
          title="Dashboard Kinerja"
          description="Pantau jumlah pegawai, nilai rata-rata, dan performa terbaik dalam satu tampilan."
          badge="Ringkasan Utama"
        />
        <PageState
          variant="loading"
          title="Memuat dashboard"
          description="Ringkasan kinerja pegawai sedang dipersiapkan."
        />
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="page-stack">
        <SectionHeader
          title="Dashboard Kinerja"
          description="Pantau jumlah pegawai, nilai rata-rata, dan performa terbaik dalam satu tampilan."
          badge="Ringkasan Utama"
        />
        <PageState
          variant="info"
          title="Dashboard belum tersedia"
          description="Data dashboard belum tersedia pada sesi ini."
          actionLabel="Muat ulang"
          onAction={() => void loadData()}
        />
      </div>
    );
  }

  return (
    <div className="page-stack">
      <SectionHeader
        title="Dashboard Kinerja"
        description="Pantau jumlah pegawai, nilai rata-rata, dan performa terbaik dalam satu tampilan."
        badge="Ringkasan Utama"
        meta="Ringkasan utama disajikan dengan tampilan yang lebih konsisten dan mudah dipantau."
      />

      {errorMessage ? (
        <InlineNotice tone="danger" title="Dashboard belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadData()}>
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="stats-grid">
        <StatsCard
          title="Jumlah Pegawai"
          value={dashboard.totals.totalEmployees}
          caption="Data aktif di sistem"
          isLoading={isLoading}
        />
        <StatsCard
          title="Total Penilaian"
          value={dashboard.totals.totalEvaluations}
          caption="Total rekam penilaian yang sudah masuk"
          isLoading={isLoading}
        />
        <StatsCard
          title="Rata Rata Nilai"
          value={formatNumber(dashboard.totals.averageScore)}
          caption={getScoreLabel(dashboard.totals.averageScore)}
          isLoading={isLoading}
          trendLabel={dashboard.totals.averageScore >= 80 ? "Sangat baik" : dashboard.totals.averageScore >= 70 ? "Stabil" : "Butuh perhatian"}
        />
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>5 Pegawai dengan Nilai Tertinggi</h3>
          <p>Diurutkan berdasarkan rata-rata nilai yang tersedia.</p>
        </div>

        <DataTable
          headers={["Nama", "NIP", "Jabatan", "Nilai"]}
          emptyMessage="Belum ada data pegawai terbaik."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
          stickyHeader
        >
          {dashboard.topEmployees.map((employee) => (
            <tr key={employee.id}>
              <td>{employee.full_name}</td>
              <td>{employee.nip}</td>
              <td>{employee.position}</td>
              <td>{formatNumber(employee.average_score || 0)}</td>
            </tr>
          ))}
        </DataTable>
      </div>
    </div>
  );
};