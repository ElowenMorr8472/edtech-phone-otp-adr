export type LessonTemplate = {
  lessonId: string;
  title: string;
  offsetDays: number;
};

export type CourseRun = {
  courseRunId: string;
  courseTitle: string;
  educatorName: string;
  lessons: LessonTemplate[];
};

export const courseRuns: Record<string, CourseRun> = {
  run_story_editing_sep: {
    courseRunId: 'run_story_editing_sep',
    courseTitle: 'Story Editing for Short-Form Creators',
    educatorName: 'Rae Okafor',
    lessons: [
      { lessonId: 'hook', title: 'Finding the opening hook', offsetDays: 2 },
      { lessonId: 'pace', title: 'Pacing the middle section', offsetDays: 7 },
      { lessonId: 'cut', title: 'Editing for the final cut', offsetDays: 10 }
    ]
  }
};

export function getCourseRun(courseRunId: string): CourseRun {
  const courseRun = courseRuns[courseRunId];
  if (!courseRun) {
    throw new Error(`Unknown course run: ${courseRunId}`);
  }
  return courseRun;
}
