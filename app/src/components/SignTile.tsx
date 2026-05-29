import { cn } from "@/lib/cn";
import type { Sign } from "@/data/types";
import { Card } from "./Card";
import { SignImage } from "./SignImage";

interface SignTileProps {
  sign: Sign;
  known?: boolean;
  onClick?: () => void;
}

export function SignTile({ sign, known, onClick }: SignTileProps) {
  return (
    <Card
      interactive
      onClick={onClick}
      className={cn("p-2 flex flex-col gap-2 text-right", "relative")}
    >
      {known && (
        <span
          className="absolute top-2 start-2 z-10 rounded-pill bg-success-tint text-success text-[11px] font-bold px-2 py-0.5"
          aria-label="ידוע"
        >
          ✓ ידוע
        </span>
      )}
      <SignImage sign={sign} className="aspect-square" />
      <p className="text-[13px] leading-tight text-text line-clamp-2 min-h-[2.6em]">
        {sign.name}
      </p>
    </Card>
  );
}
