import { ReactNode } from "react";
import { PageState } from "@/shared/components/PageState";

type DataTableProps = {
  headers: string[];
  children?: ReactNode;
  isLoading?: boolean;
  loadingMessage?: string;
  emptyMessage?: string;
  emptyDescription?: string;
  errorMessage?: string;
  retryLabel?: string;
  onRetry?: () => void;
  toolbar?: ReactNode;
  stickyHeader?: boolean;
  tableClassName?: string;
  wrapperClassName?: string;
};

export const DataTable = ({
  headers,
  children,
  isLoading = false,
  loadingMessage = "Memuat data...",
  emptyMessage = "Belum ada data untuk ditampilkan.",
  emptyDescription,
  errorMessage = "",
  retryLabel = "Muat ulang",
  onRetry,
  toolbar,
  stickyHeader = false,
  tableClassName = "",
  wrapperClassName = ""
}: DataTableProps) => {
  const childCount = Array.isArray(children)
    ? children.filter(Boolean).length
    : children
      ? 1
      : 0;

  const lastHeader = headers[headers.length - 1]?.trim().toLowerCase() || "";
  const hasActionColumn = lastHeader === "aksi" || lastHeader.includes("aksi");

  const composedTableClassName = [
    "table",
    stickyHeader ? "table-sticky-header" : "",
    hasActionColumn ? "table-has-action-column" : "",
    tableClassName
  ]
    .filter(Boolean)
    .join(" ");

  const renderStateRow = (state: ReactNode) => (
    <tr>
      <td colSpan={headers.length} className="table-empty-state">
        {state}
      </td>
    </tr>
  );

  const composedWrapperClassName = ["table-wrap", wrapperClassName].filter(Boolean).join(" ");

  return (
    <div className={composedWrapperClassName}>
      {toolbar ? <div className="data-table-toolbar">{toolbar}</div> : null}

      <table className={composedTableClassName}>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {isLoading
            ? renderStateRow(
                <PageState
                  compact
                  variant="loading"
                  title="Memuat tabel"
                  description={loadingMessage}
                />
              )
            : errorMessage
              ? renderStateRow(
                  <PageState
                    compact
                    variant="error"
                    title="Tabel belum dapat ditampilkan"
                    description={errorMessage}
                    actionLabel={onRetry ? retryLabel : undefined}
                    onAction={onRetry}
                  />
                )
              : childCount > 0
                ? children
                : renderStateRow(
                    <PageState
                      compact
                      variant="empty"
                      title="Belum ada data"
                      description={emptyDescription || emptyMessage}
                    />
                  )}
        </tbody>
      </table>
    </div>
  );
};