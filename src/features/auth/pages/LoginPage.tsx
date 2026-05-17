import { FormEvent, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth/context/AuthContext";

export const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, login, mustChangePassword } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTo =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
    "/dashboard";

  if (isAuthenticated) {
    return <Navigate to={mustChangePassword ? "/change-password" : redirectTo} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const session = await login(username, password);
      navigate(session.mustChangePassword ? "/change-password" : redirectTo, {
        replace: true,
        state: { from: location.state?.from }
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Login belum dapat diproses"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-shell">
        <section className="login-hero">
          <div className="login-brand-logo-frame" aria-label="Logo SULAPA">
            <img src="/logo-sulapa-login.png" alt="Logo SULAPA" className="login-brand-logo" />
          </div>
          <h1>Sistem Utama Laporan, Aksi, Perencanaan, dan Analitik</h1>
          <p>
            Platform kerja terpadu untuk perencanaan, pelaksanaan, monitoring, evaluasi, dan tindak lanjut kinerja pegawai di lingkungan BPS Kabupaten Luwu.
          </p>

          <div className="login-hero-points login-hero-points-compact">
            <div className="login-hero-point">
              <span className="login-point-dot blue" />
              <div>
                <strong>Satu akun, multi role</strong>
                <p>Hak akses dan menu menyesuaikan role aktif pengguna sesuai tugasnya.</p>
              </div>
            </div>

            <div className="login-hero-point">
              <span className="login-point-dot green" />
              <div>
                <strong>Selaras proses BPS</strong>
                <p>Dirapikan untuk kebutuhan operasional BPS, lebih bersih, dan siap dipakai saat rilis.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="login-card-wrap">
          <div className="login-card">
            <div className="login-card-header">
              <h2>Masuk</h2>
              <p>Masukkan username dan password akun pegawai Anda.</p>
            </div>

            <form onSubmit={handleSubmit} className="login-form">
              <label className="login-field">
                <span>Username</span>
                <input
                  type="text"
                  placeholder="Masukkan username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                />
              </label>

              <label className="login-field">
                <span>Password</span>
                <input
                  type="password"
                  placeholder="Masukkan password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                />
              </label>

              {errorMessage ? (
                <div className="login-alert error">{errorMessage}</div>
              ) : null}

              <button type="submit" className="login-submit" disabled={isSubmitting}>
                {isSubmitting ? "Memproses..." : "Masuk"}
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
};
