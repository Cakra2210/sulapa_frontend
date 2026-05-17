import React, { useEffect, useState } from "react";
import axios from "axios";

type KpiData = {
  capaiIkU: number;
  ikuTercapai: number;
  penugasanAktif: number;
  aktivitasBulanIni: number;
};

type Aktivitas = {
  title: string;
  subtitle: string;
  status: string;
};

export const Dashboard = () => {
  const [kpi, setKpi] = useState<KpiData | null>(null);
  const [aktivitas, setAktivitas] = useState<Aktivitas[]>([]);

  const fetchDashboard = async () => {
    try {
      const { data } = await axios.get("/api/dashboard");
      setKpi(data.kpi);
      setAktivitas(data.aktivitas);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDashboard();
    const interval = setInterval(fetchDashboard, 10000);
    return () => clearInterval(interval);
  }, []);

  if (!kpi) return <div>Loading...</div>;

  return (
    <div className="page-stack">
      <div className="stats-grid">
        <div className="stats-card"><h3>Capaian IKU Utama</h3><p>{kpi.capaiIkU}%</p></div>
        <div className="stats-card"><h3>IKU Tercapai</h3><p>{kpi.ikuTercapai}</p></div>
        <div className="stats-card"><h3>Penugasan Aktif</h3><p>{kpi.penugasanAktif}</p></div>
        <div className="stats-card"><h3>Aktivitas Bulan Ini</h3><p>{kpi.aktivitasBulanIni}</p></div>
      </div>
      <div className="stats-grid">
        <div className="panel">
          <h4>Aktivitas Terbaru</h4>
          <ul>
            {aktivitas.map((act,i)=>(<li key={i}><strong>{act.title}</strong><span>{act.subtitle}</span><span>{act.status}</span></li>))}
          </ul>
        </div>
      </div>
    </div>
  );
};