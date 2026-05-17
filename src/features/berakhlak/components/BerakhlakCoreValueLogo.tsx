type BerakhlakCoreValueKey =
  | "pelayanan"
  | "akuntabel"
  | "kompeten"
  | "harmonis"
  | "loyal"
  | "adaptif"
  | "kolaboratif";

type CoreValueConfig = {
  shortLabel: string;
  imagePath: string;
};

const CORE_VALUE_CONFIG: Record<BerakhlakCoreValueKey, CoreValueConfig> = {
  pelayanan: {
    shortLabel: "Berorientasi Pelayanan",
    imagePath: "/berakhlak-logos/pelayanan.png"
  },
  akuntabel: {
    shortLabel: "Akuntabel",
    imagePath: "/berakhlak-logos/akuntabel.png"
  },
  kompeten: {
    shortLabel: "Kompeten",
    imagePath: "/berakhlak-logos/kompeten.png"
  },
  harmonis: {
    shortLabel: "Harmonis",
    imagePath: "/berakhlak-logos/harmonis.png"
  },
  loyal: {
    shortLabel: "Loyal",
    imagePath: "/berakhlak-logos/loyal.png"
  },
  adaptif: {
    shortLabel: "Adaptif",
    imagePath: "/berakhlak-logos/adaptif.png"
  },
  kolaboratif: {
    shortLabel: "Kolaboratif",
    imagePath: "/berakhlak-logos/kolaboratif.png"
  }
};

type BerakhlakCoreValueLogoProps = {
  valueKey: BerakhlakCoreValueKey;
  compact?: boolean;
};

export const BerakhlakCoreValueLogo = ({
  valueKey,
  compact = false
}: BerakhlakCoreValueLogoProps) => {
  const config = CORE_VALUE_CONFIG[valueKey];

  return (
    <span
      className={`berakhlak-core-logo${compact ? " is-compact" : ""}`}
      aria-label={config.shortLabel}
      title={config.shortLabel}
    >
      <img
        src={config.imagePath}
        alt={config.shortLabel}
        className="berakhlak-core-logo-image"
        loading="lazy"
      />
    </span>
  );
};

export type { BerakhlakCoreValueKey };
