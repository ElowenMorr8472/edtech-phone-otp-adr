import { buildLessonPlan, type DatedLesson } from './learning_deadlines.js';

type PendingChallenge = {
  challengeId: string;
  phone: string;
  courseRunId: string;
  learnerName: string;
  requestedAt: string;
};

export type LearnerAccess = {
  learnerId: string;
  learnerName: string;
  phone: string;
  courseRunId: string;
  verifiedOn: string;
  access: 'active';
};

const pendingChallenges = new Map<string, PendingChallenge>();
const learnerAccessByCourse = new Map<string, LearnerAccess[]>();

function slugifyName(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export function createChallenge(input: Omit<PendingChallenge, 'challengeId' | 'requestedAt'>): PendingChallenge {
  const challengeId = `challenge_${Math.random().toString(36).slice(2, 10)}`;
  const challenge: PendingChallenge = {
    challengeId,
    requestedAt: new Date().toISOString(),
    ...input
  };
  pendingChallenges.set(challengeId, challenge);
  return challenge;
}

export function getChallenge(challengeId: string): PendingChallenge | undefined {
  return pendingChallenges.get(challengeId);
}

export function activateLearner(challengeId: string, verifiedOn: string): { learner: LearnerAccess; lessonPlan: DatedLesson[] } {
  const challenge = pendingChallenges.get(challengeId);
  if (!challenge) {
    throw new Error('Unknown challenge');
  }

  const learner: LearnerAccess = {
    learnerId: `learner_${slugifyName(challenge.learnerName)}`,
    learnerName: challenge.learnerName,
    phone: challenge.phone,
    courseRunId: challenge.courseRunId,
    verifiedOn,
    access: 'active'
  };

  const existing = learnerAccessByCourse.get(challenge.courseRunId) ?? [];
  const withoutSameLearner = existing.filter((item) => item.learnerId !== learner.learnerId);
  withoutSameLearner.push(learner);
  learnerAccessByCourse.set(challenge.courseRunId, withoutSameLearner);
  pendingChallenges.delete(challengeId);

  return {
    learner,
    lessonPlan: buildLessonPlan(challenge.courseRunId, verifiedOn)
  };
}

export function listLearners(courseRunId: string): LearnerAccess[] {
  return learnerAccessByCourse.get(courseRunId) ?? [];
}
