type BadgeProps = {
  text: string;
  tone?: "neutral" | "success" | "warning" | "danger";
};

export const Badge = ({ text, tone = "neutral" }: BadgeProps) => {
  return <span className={`badge badge-${tone}`}>{text}</span>;
};
