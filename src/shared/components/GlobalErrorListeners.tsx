import { useEffect } from "react";
import { useToast } from "@/shared/components/ToastProvider";

export const GlobalErrorListeners = () => {
  const toast = useToast();

  useEffect(() => {
    const handleWindowError = (event: ErrorEvent) => {
      const message =
        event.error?.message ||
        event.message ||
        "Terjadi kesalahan pada browser saat memproses halaman.";

      console.error("Window error:", event.error || event.message);
      toast.error("Terjadi kesalahan aplikasi", message);
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason as
        | { message?: string; response?: { data?: { message?: string } } }
        | string
        | undefined;

      const message =
        (typeof reason === "object" && reason?.response?.data?.message) ||
        (typeof reason === "object" && reason?.message) ||
        (typeof reason === "string" ? reason : "") ||
        "Permintaan ke server gagal diselesaikan.";

      console.error("Unhandled promise rejection:", event.reason);
      toast.warning("Permintaan belum berhasil", message);
    };

    window.addEventListener("error", handleWindowError);
    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    return () => {
      window.removeEventListener("error", handleWindowError);
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
    };
  }, [toast]);

  return null;
};