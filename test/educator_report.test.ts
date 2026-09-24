import { describe, expect, it } from 'vitest';
import { createChallenge, activateLearner } from '../src/learner_access_store.js';
import { buildEducatorReport } from '../src/educator_report.js';

describe('educator reporting', () => {
  it('marks a learner overdue when an early lesson passed and a later lesson is close', () => {
    const challenge = createChallenge({
      phone: '+14155550100',
      courseRunId: 'run_story_editing_sep',
      learnerName: 'Mina'
    });

    activateLearner(challenge.challengeId, '2026-09-10');

    const report = buildEducatorReport('run_story_editing_sep', '2026-09-17');
    expect(report.totals.learners).toBe(1);
    expect(report.totals.overdue).toBe(1);
    expect(report.learners[0]).toMatchObject({
      learnerName: 'Mina',
      status: 'overdue',
      overdueLessons: 1,
      dueSoonLessons: 1
    });
  });
});
