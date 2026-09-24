import { getCourseRun } from './course_catalog.js';
import { buildLessonPlan } from './learning_deadlines.js';
import { listLearners } from './learner_access_store.js';

export type EducatorLearnerRow = {
  learnerId: string;
  learnerName: string;
  verifiedOn: string;
  status: 'on_track' | 'due_soon' | 'overdue';
  overdueLessons: number;
  dueSoonLessons: number;
};

export type EducatorReport = {
  courseRunId: string;
  courseTitle: string;
  educatorName: string;
  generatedOn: string;
  totals: {
    learners: number;
    onTrack: number;
    dueSoon: number;
    overdue: number;
  };
  learners: EducatorLearnerRow[];
};

export function buildEducatorReport(courseRunId: string, asOf: string): EducatorReport {
  const courseRun = getCourseRun(courseRunId);
  const learners = listLearners(courseRunId);

  const rows = learners.map((learner) => {
    const plan = buildLessonPlan(courseRunId, learner.verifiedOn, asOf);
    const overdueLessons = plan.filter((lesson) => lesson.state === 'overdue').length;
    const dueSoonLessons = plan.filter((lesson) => lesson.state === 'due_soon').length;
    const status = overdueLessons > 0 ? 'overdue' : dueSoonLessons > 0 ? 'due_soon' : 'on_track';

    return {
      learnerId: learner.learnerId,
      learnerName: learner.learnerName,
      verifiedOn: learner.verifiedOn,
      status,
      overdueLessons,
      dueSoonLessons
    } satisfies EducatorLearnerRow;
  });

  return {
    courseRunId,
    courseTitle: courseRun.courseTitle,
    educatorName: courseRun.educatorName,
    generatedOn: asOf,
    totals: {
      learners: rows.length,
      onTrack: rows.filter((row) => row.status === 'on_track').length,
      dueSoon: rows.filter((row) => row.status === 'due_soon').length,
      overdue: rows.filter((row) => row.status === 'overdue').length
    },
    learners: rows
  };
}
