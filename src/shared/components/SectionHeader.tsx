import { ReactNode } from "react";

type SectionHeaderProps = {
  title: string;
  description: string;
  badge?: string;
  meta?: ReactNode;
  actions?: ReactNode;
};

export const SectionHeader = ({
  title,
  description,
  badge: _badge,
  meta: _meta,
  actions
}: SectionHeaderProps) => {
  return (
    <div className={`section-header ${actions ? "section-header-flex" : ""}`}>
      <div className="section-header-copy">
        <h1>{title}</h1>
        <p>{description}</p>
      </div>

      {actions ? <div className="section-header-actions">{actions}</div> : null}
    </div>
  );
};