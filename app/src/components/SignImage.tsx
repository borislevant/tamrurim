import { useState } from "react";
import { cn } from "@/lib/cn";
import { asset } from "@/lib/asset";
import type { Sign } from "@/data/types";

interface SignImageProps {
  sign: Sign;
  className?: string;
}

// Big, crisp sign on a quiet frame. Falls back to the sign code if the SVG
// ever fails to load (defensive — validation guarantees assets exist).
export function SignImage({ sign, className }: SignImageProps) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-tile bg-white p-3",
        className,
      )}
    >
      {failed ? (
        <span className="tabular text-2xl font-bold text-text-muted">
          {sign.id}
        </span>
      ) : (
        <img
          src={asset(sign.image)}
          alt={sign.name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-contain"
        />
      )}
    </div>
  );
}
