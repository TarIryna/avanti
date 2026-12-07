import { getSeasonQuery } from "@/data";
import { WinterIcon as Icon } from "./styles";

const winterSeasons = getSeasonQuery("winter");

export default function WinterIcon({ season, className }) {
  if (!winterSeasons.includes(Number(season))) return null;

  return (
    <Icon className={className} role="img" aria-label="Зимовий сезон" title="Зимовий сезон">
      <svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true">
        <circle cx="24" cy="24" r="23" fill="#e8f5ff" stroke="#7ab8df" strokeWidth="2" />
        <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 10v28m-4-25 4 4 4-4m-8 22 4-4 4 4" />
          <path d="M24 10v28m-4-25 4 4 4-4m-8 22 4-4 4 4" transform="rotate(60 24 24)" />
          <path d="M24 10v28m-4-25 4 4 4-4m-8 22 4-4 4 4" transform="rotate(120 24 24)" />
        </g>
      </svg>
    </Icon>
  );
}
