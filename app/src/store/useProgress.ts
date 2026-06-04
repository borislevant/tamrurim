import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { ExamAttempt, ManualLessonProgress, PracticeMode } from "@/data/types";
import { review } from "@/engine/scheduler";
import { emptySignState } from "./ProgressStore";
import { LocalStorageProgressStore } from "./localStorageStore";

// Phase 1: a single localStorage-backed store. Swappable for Supabase in Phase 3.
export const store = new LocalStorageProgressStore();

const KEY = {
  stats: ["stats"] as const,
  signStates: ["signStates"] as const,
  examAttempts: ["examAttempts"] as const,
  answerEvents: ["answerEvents"] as const,
  questionStates: ["questionStates"] as const,
  questionAnswerEvents: ["questionAnswerEvents"] as const,
  manualLessonProgress: ["manualLessonProgress"] as const,
};

export function useStats() {
  return useQuery({ queryKey: KEY.stats, queryFn: () => store.getStats() });
}

export function useSignStates() {
  return useQuery({
    queryKey: KEY.signStates,
    queryFn: () => store.getSignStates(),
  });
}

export function useRecordAnswer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      signId: string;
      isCorrect: boolean;
      mode: PracticeMode;
    }) => {
      const states = await store.getSignStates();
      const prev = states[input.signId] ?? emptySignState(input.signId);
      // Adaptive SM-2 update (SPEC §4.1) instead of the Phase 1 inline tally.
      await store.upsertSignState(review(prev, input.isCorrect));
      await store.recordAnswer({
        id: crypto.randomUUID(),
        signId: input.signId,
        mode: input.mode,
        isCorrect: input.isCorrect,
        createdAt: Date.now(),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY.stats });
      qc.invalidateQueries({ queryKey: KEY.signStates });
      qc.invalidateQueries({ queryKey: KEY.answerEvents });
    },
  });
}

export function useQuestionStates() {
  return useQuery({
    queryKey: KEY.questionStates,
    queryFn: () => store.getQuestionStates(),
  });
}

export function useQuestionAnswerEvents() {
  return useQuery({
    queryKey: KEY.questionAnswerEvents,
    queryFn: () => store.getQuestionAnswerEvents(),
  });
}

export function useManualLessonProgress() {
  return useQuery({
    queryKey: KEY.manualLessonProgress,
    queryFn: () => store.getManualLessonProgress(),
  });
}

export function useMarkManualLessonViewed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (lessonId: string) => {
      const all = await store.getManualLessonProgress();
      const prev = all[lessonId] ?? emptyManualLessonProgress(lessonId);
      await store.upsertManualLessonProgress({
        ...prev,
        lastViewedAt: Date.now(),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY.manualLessonProgress });
    },
  });
}

export function useSetManualLessonCompleted() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { lessonId: string; completed: boolean }) => {
      const all = await store.getManualLessonProgress();
      const prev = all[input.lessonId] ?? emptyManualLessonProgress(input.lessonId);
      await store.upsertManualLessonProgress({
        ...prev,
        lastViewedAt: Date.now(),
        completedAt: input.completed ? Date.now() : null,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY.manualLessonProgress });
    },
  });
}

// Records a theory-question answer: adaptive SM-2 update on the question's state
// + an append-only answer event. `mode` is "theory" for the practice deck and
// "exam" when grading a finished exam.
export function useRecordQuestionAnswer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      questionId: string;
      isCorrect: boolean;
      mode: PracticeMode;
    }) => {
      const states = await store.getQuestionStates();
      const prev = states[input.questionId] ?? emptySignState(input.questionId);
      await store.upsertQuestionState(review(prev, input.isCorrect));
      await store.recordQuestionAnswer({
        id: crypto.randomUUID(),
        signId: input.questionId,
        mode: input.mode,
        isCorrect: input.isCorrect,
        createdAt: Date.now(),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY.questionStates });
      qc.invalidateQueries({ queryKey: KEY.questionAnswerEvents });
    },
  });
}

export function useExamAttempts() {
  return useQuery({
    queryKey: KEY.examAttempts,
    queryFn: () => store.getExamAttempts(),
  });
}

export function useAnswerEvents() {
  return useQuery({
    queryKey: KEY.answerEvents,
    queryFn: () => store.getAnswerEvents(),
  });
}

export function useSaveExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (attempt: ExamAttempt) => store.saveExamAttempt(attempt),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY.examAttempts });
    },
  });
}

export function useToggleKnown() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (signId: string) => {
      const states = await store.getSignStates();
      const prev = states[signId] ?? emptySignState(signId);
      await store.upsertSignState({ ...prev, known: !prev.known });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY.stats });
      qc.invalidateQueries({ queryKey: KEY.signStates });
    },
  });
}

function emptyManualLessonProgress(lessonId: string): ManualLessonProgress {
  return {
    lessonId,
    lastViewedAt: null,
    completedAt: null,
  };
}
