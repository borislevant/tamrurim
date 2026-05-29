import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Pill } from "@/components/Pill";
import { SignTile } from "@/components/SignTile";
import { Sheet } from "@/components/Sheet";
import { SignImage } from "@/components/SignImage";
import { Button } from "@/components/Button";
import { CATEGORIES, CATEGORY_ORDER, SIGNS } from "@/data/signs";
import type { CategoryId, Sign } from "@/data/types";
import { useSignStates, useToggleKnown } from "@/store/useProgress";

type Filter = CategoryId | "all";

export function Study() {
  const [params, setParams] = useSearchParams();
  const initialCat = (params.get("cat") as Filter) ?? "all";
  const [filter, setFilter] = useState<Filter>(
    CATEGORY_ORDER.includes(initialCat as CategoryId) ? initialCat : "all",
  );
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Sign | null>(null);

  const signStates = useSignStates();
  const toggleKnown = useToggleKnown();

  const setCat = (f: Filter) => {
    setFilter(f);
    if (f === "all") setParams({});
    else setParams({ cat: f });
  };

  const results = useMemo(() => {
    const q = query.trim();
    return SIGNS.filter((s) => {
      if (filter !== "all" && s.category !== filter) return false;
      if (!q) return true;
      return (
        s.name.includes(q) || s.meaning.includes(q) || s.id.includes(q)
      );
    });
  }, [filter, query]);

  const selectedKnown = selected
    ? Boolean(signStates.data?.[selected.id]?.known)
    : false;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-heading text-[22px] font-bold">לימוד</h1>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="חיפוש לפי שם, תיאור או מספר…"
        className="h-11 rounded-btn border border-border bg-surface px-4 text-[16px] text-text placeholder:text-text-muted"
      />

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
        <Pill active={filter === "all"} onClick={() => setCat("all")}>
          הכל
        </Pill>
        {CATEGORY_ORDER.map((cat) => (
          <Pill
            key={cat}
            active={filter === cat}
            onClick={() => setCat(cat)}
          >
            {CATEGORIES[cat]}
          </Pill>
        ))}
      </div>

      {results.length === 0 ? (
        <div className="text-center py-16 text-text-muted">
          <p className="text-[16px]">לא נמצאו תמרורים</p>
          <p className="text-[13px] mt-1">נסה לנקות את החיפוש או הסינון.</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {results.map((sign) => (
            <SignTile
              key={sign.id}
              sign={sign}
              known={Boolean(signStates.data?.[sign.id]?.known)}
              onClick={() => setSelected(sign)}
            />
          ))}
        </div>
      )}

      <Sheet
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.name}
      >
        {selected && (
          <div className="flex flex-col gap-4">
            <SignImage sign={selected} className="h-48" />
            <div>
              <span className="rounded-pill bg-brand-tint text-brand text-[12px] font-semibold px-3 py-1">
                {selected.categoryHe}
              </span>
            </div>
            <p className="text-[16px] leading-relaxed text-text">
              {selected.meaning}
            </p>
            <Button
              variant={selectedKnown ? "secondary" : "primary"}
              onClick={() => toggleKnown.mutate(selected.id)}
            >
              {selectedKnown ? "סמן לחזרה" : "סמן כידוע ✓"}
            </Button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
