import { Link } from "react-router-dom";

export const NotFoundPage = () => {
  return (
    <div className="app-fallback-shell">
      <div className="app-fallback-card route-not-found-card">
        <div className="app-fallback-badge">404</div>
        <h1>Halaman tidak ditemukan</h1>
        <p>
          Alamat yang Anda buka tidak tersedia atau sudah dipindahkan. Gunakan menu
          di samping atau kembali ke dashboard untuk melanjutkan pekerjaan Anda.
        </p>

        <div className="app-fallback-actions">
          <Link to="/dashboard" className="button-primary">
            Ke Dashboard
          </Link>
          <Link to="/login" className="button-secondary">
            Ke Login
          </Link>
        </div>
      </div>
    </div>
  );
};