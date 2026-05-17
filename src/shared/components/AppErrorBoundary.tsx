import React, { ErrorInfo, ReactNode } from "react";
import { Button } from "@/shared/components/Button";

type AppErrorBoundaryProps = {
  children: ReactNode;
};

type AppErrorBoundaryState = {
  hasError: boolean;
  errorMessage: string;
};

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    errorMessage: ""
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Terjadi kesalahan yang tidak terduga."
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled React error:", error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  handleGoHome = () => {
    window.history.pushState({}, "", "/dashboard");
    window.dispatchEvent(new PopStateEvent("popstate"));
    this.setState({ hasError: false, errorMessage: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="app-fallback-shell">
          <div className="app-fallback-card">
            <div className="app-fallback-badge">Aplikasi perlu dirender ulang</div>
            <h1>Terjadi gangguan saat menampilkan halaman</h1>
            <p>
              Halaman ini gagal dirender sepenuhnya. Data Anda tidak selalu hilang,
              tetapi tampilan perlu dirender ulang agar aplikasi kembali stabil.
            </p>

            <div className="app-fallback-error">
              <strong>Detail teknis</strong>
              <span>{this.state.errorMessage}</span>
            </div>

            <div className="app-fallback-actions">
              <Button variant="primary" leftIcon="refresh" onClick={this.handleReload}>
                Render Ulang
              </Button>
              <Button variant="outline" leftIcon="eye" onClick={this.handleGoHome}>
                Kembali ke Dashboard
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}