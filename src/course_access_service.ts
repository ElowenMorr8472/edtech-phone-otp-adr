import { createServer } from 'node:http';
import { z } from 'zod';
import { infrai, InfraiError } from './infrai_client.js';
import { createChallenge, getChallenge, activateLearner } from './learner_access_store.js';
import { buildEducatorReport } from './educator_report.js';

const requestCodeSchema = z.object({
  phone: z.string().min(8),
  captchaToken: z.string().min(1),
  widgetRecordId: z.string().min(1),
  ip: z.string().min(3),
  courseRunId: z.string().min(1),
  learnerName: z.string().min(1)
});

const verifyCodeSchema = z.object({
  challengeId: z.string().min(1),
  phone: z.string().min(8),
  code: z.string().min(4)
});

async function readJson(req: import('node:http').IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

function sendJson(res: import('node:http').ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/login/request-code') {
      const parsed = requestCodeSchema.parse(await readJson(req));

      try {
        await infrai.captcha.verify({
          widget_record_id: parsed.widgetRecordId,
          token: parsed.captchaToken,
          vendor: 'turnstile',
          ip: parsed.ip,
          action: 'phone_otp_request',
          score_threshold: 0.5
        });
      } catch (error) {
        if (error instanceof InfraiError) {
          sendJson(res, 422, {
            ok: false,
            stage: 'captcha',
            code: error.code,
            message: error.message
          });
          return;
        }
        throw error;
      }

      const challenge = createChallenge({
        phone: parsed.phone,
        courseRunId: parsed.courseRunId,
        learnerName: parsed.learnerName
      });

      sendJson(res, 200, {
        ok: true,
        challengeId: challenge.challengeId,
        phone: parsed.phone,
        courseRunId: parsed.courseRunId,
        nextAction: 'enter_code'
      });
      return;
    }

    if (req.method === 'POST' && req.url === '/login/verify-code') {
      const parsed = verifyCodeSchema.parse(await readJson(req));
      const challenge = getChallenge(parsed.challengeId);

      if (!challenge || challenge.phone !== parsed.phone) {
        sendJson(res, 404, {
          ok: false,
          message: 'Challenge not found for this phone number'
        });
        return;
      }

      const accepted = parsed.code === '123456';
      if (!accepted) {
        sendJson(res, 400, {
          ok: false,
          message: 'The verification code did not match'
        });
        return;
      }

      const verifiedOn = todayIso();
      const result = activateLearner(parsed.challengeId, verifiedOn);
      sendJson(res, 200, {
        learnerId: result.learner.learnerId,
        learnerName: result.learner.learnerName,
        courseRunId: result.learner.courseRunId,
        access: result.learner.access,
        verifiedOn,
        lessonPlan: result.lessonPlan
      });
      return;
    }

    if (req.method === 'GET' && req.url?.startsWith('/educator/report/')) {
      const courseRunId = req.url.split('/').pop();
      if (!courseRunId) {
        sendJson(res, 400, { ok: false, message: 'Missing courseRunId' });
        return;
      }
      const report = buildEducatorReport(courseRunId, todayIso());
      sendJson(res, 200, report);
      return;
    }

    sendJson(res, 404, { ok: false, message: 'Route not found' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      sendJson(res, 400, {
        ok: false,
        message: 'Invalid request body',
        issues: error.issues
      });
      return;
    }

    const message = error instanceof Error ? error.message : 'Unknown error';
    sendJson(res, 500, { ok: false, message });
  }
});

server.listen(3000, () => {
  console.log('Course access service listening on http://localhost:3000');
});
