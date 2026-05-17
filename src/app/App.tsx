import { AppRoutes } from "@/app/routes/AppRoutes";
import { AppErrorBoundary } from "@/shared/components/AppErrorBoundary";
import { GlobalErrorListeners } from "@/shared/components/GlobalErrorListeners";
import { ToastProvider } from "@/shared/components/ToastProvider";

function App() {
  return (
    <AppErrorBoundary>
      <ToastProvider>
        <GlobalErrorListeners />
        <AppRoutes />
      </ToastProvider>
    </AppErrorBoundary>
  );
}

export default App;