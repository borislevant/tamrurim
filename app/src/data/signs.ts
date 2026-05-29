import raw from "../../data/signs.v1.json";
import { signsFileSchema, type CategoryId, type Sign } from "./types";

// Validate the bundled dataset once at module load. The data ships in the
// bundle (imported, never fetched at runtime) — this is the permanent fix for
// the legacy "0 תמרורים במאגר" loading bug.
const parsed = signsFileSchema.parse(raw);

export const SIGNS: Sign[] = parsed.signs;

export const CATEGORIES = parsed.categories as Record<CategoryId, string>;

export const CATEGORY_ORDER: CategoryId[] = [
  "warning",
  "mandatory",
  "priority",
  "prohibition",
  "publicTransport",
  "info",
  "workZone",
];

const byId = new Map(SIGNS.map((s) => [s.id, s]));

export function getSign(id: string): Sign | undefined {
  return byId.get(id);
}

export function signsByCategory(category: CategoryId): Sign[] {
  return SIGNS.filter((s) => s.category === category);
}
