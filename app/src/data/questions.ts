import raw from "../../data/questions.v1.json";
import { questionsFileSchema, type TheoryQuestion } from "./types";

// Validate the bundled official question pool once at module load. Like signs,
// the data ships in the bundle (imported, never fetched at runtime).
const parsed = questionsFileSchema.parse(raw);

export const QUESTIONS: TheoryQuestion[] = parsed.questions;

export const TOPICS: string[] = parsed.categories;

const byId = new Map(QUESTIONS.map((q) => [q.id, q]));

export function getQuestion(id: string): TheoryQuestion | undefined {
  return byId.get(id);
}

export function questionsByTopic(topic: string): TheoryQuestion[] {
  return QUESTIONS.filter((q) => q.category === topic);
}
