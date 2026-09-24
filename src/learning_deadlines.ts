import { getCourseRun } from './course_catalog.js';

export type LessonState = 'upcoming' | 'due_soon' | 'overdue';

export type DatedLesson = {
  lessonId: string;
  title: string;
  dueOn: string;
  state: LessonState;
};

export function toIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function lessonStateFromDates(dueOn: string, asOf: string): LessonState {
  const due = new Date(`${dueOn}T00:00:00.000Z`);
  const reportDay = new Date(`${asOf}T00:00:00.000Z`);
  const diffDays = Math.round((due.getTime() - reportDay.getTime()) / 86400000);
  if (diffDays < 0) return 'overdue';
  if (diffDays <= 2) return 'due_soon';
  return 'upcoming';
}

export function buildLessonPlan(courseRunId: string, verifiedOn: string, asOf = verifiedOn): DatedLesson[] {
  const courseRun = getCourseRun(courseRunId);
  const verifiedDate = new Date(`${verifiedOn}T00:00:00.000Z`);

  return courseRun.lessons.map((lesson) => {
    const dueOn = toIsoDate(addDays(verifiedDate, lesson.offsetDays));
    return {
      lessonId: lesson.lessonId,
      title: lesson.title,
      dueOn,
      state: lessonStateFromDates(dueOn, asOf)
    };
  });
}
