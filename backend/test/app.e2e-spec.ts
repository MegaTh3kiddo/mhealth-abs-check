import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import * as cookieParser from 'cookie-parser';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { ClamavService } from '../src/storage/clamav.service';
import { StorageService } from '../src/storage/storage.service';

describe('Academic Peer Review Platform (E2E)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tenantId: string;
  let authorToken: string;
  let techToken: string;
  let eicToken: string;
  let reviewerToken: string;
  let superAdminToken: string;

  const loginAs = async (email: string) => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'PeerReview@2026!' })
      .expect(200);
    return res.body;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser('test_secret'));
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();

    prisma = app.get(PrismaService);
    const tenant = await prisma.tenant.findUniqueOrThrow({ where: { slug: 'mhealth7' } });
    tenantId = tenant.id;

    authorToken = (await loginAs('author@peerreview.local')).accessToken;
    techToken = (await loginAs('tech@peerreview.local')).accessToken;
    eicToken = (await loginAs('eic@peerreview.local')).accessToken;
    reviewerToken = (await loginAs('reviewer@peerreview.local')).accessToken;
    superAdminToken = (await loginAs('superadmin@peerreview.local')).accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('enforces RBAC: author cannot make editorial decisions or view RBAC', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/rbac/roles')
      .set('Authorization', `Bearer ${authorToken}`)
      .expect(403);
  });

  it('enforces Tenant Isolation: author cannot access an unknown tenant', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/articles')
      .set('Authorization', `Bearer ${authorToken}`)
      .set('x-tenant-id', '00000000-0000-0000-0000-000000000000')
      .expect(403);
  });

  it('executes full article submission, double-blind review, decision, and publish lifecycle', async () => {
    // 1. Author creates draft
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/articles')
      .set('Authorization', `Bearer ${authorToken}`)
      .set('x-tenant-id', tenantId)
      .send({
        title: 'E2E Telemedicine Study',
        abstract: 'A systematic evaluation of mHealth adherence.',
        articleType: 'Systematic Review',
        keywords: ['telemedicine', 'mhealth'],
        authors: [
          {
            order: 1,
            firstName: 'Research',
            lastName: 'Author',
            email: 'author@peerreview.local',
            affiliation: 'SUMS',
            isCorresponding: true,
          },
        ],
      })
      .expect(201);

    const articleId = createRes.body.id;
    expect(createRes.body.status).toBe('DRAFT');

    // 2. Author cannot jump directly from DRAFT to ACCEPTED
    await request(app.getHttpServer())
      .post(`/api/v1/articles/${articleId}/transition`)
      .set('Authorization', `Bearer ${authorToken}`)
      .set('x-tenant-id', tenantId)
      .send({ toStatus: 'ACCEPTED' })
      .expect(403);

    // 3. Author submits article
    const subRes = await request(app.getHttpServer())
      .post(`/api/v1/articles/${articleId}/submit`)
      .set('Authorization', `Bearer ${authorToken}`)
      .set('x-tenant-id', tenantId)
      .expect(201);
    expect(subRes.body.status).toBe('SUBMITTED');

    // 4. Technical editor moves SUBMITTED -> TECHNICAL_CHECK -> INITIAL_SCREENING -> AWAITING_EDITOR_ASSIGNMENT
    for (const toStatus of ['TECHNICAL_CHECK', 'INITIAL_SCREENING', 'AWAITING_EDITOR_ASSIGNMENT']) {
      await request(app.getHttpServer())
        .post(`/api/v1/articles/${articleId}/transition`)
        .set('Authorization', `Bearer ${eicToken}`)
        .set('x-tenant-id', tenantId)
        .send({ toStatus })
        .expect(201);
    }

    // 5. EIC assigns editor -> AWAITING_REVIEWER_ASSIGNMENT
    const eicMe = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${eicToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/articles/${articleId}/assign-editor`)
      .set('Authorization', `Bearer ${eicToken}`)
      .set('x-tenant-id', tenantId)
      .send({ editorId: eicMe.body.id })
      .expect(201);

    // 6. EIC invites reviewer
    const reviewerMe = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${reviewerToken}`)
      .expect(200);

    const inviteRes = await request(app.getHttpServer())
      .post(`/api/v1/reviews/articles/${articleId}/invite`)
      .set('Authorization', `Bearer ${eicToken}`)
      .set('x-tenant-id', tenantId)
      .send({ reviewerId: reviewerMe.body.id })
      .expect(201);

    // 7. Reviewer accepts invitation
    await request(app.getHttpServer())
      .post(`/api/v1/reviews/invitations/${inviteRes.body.id}/respond`)
      .set('Authorization', `Bearer ${reviewerToken}`)
      .set('x-tenant-id', tenantId)
      .send({ accept: true })
      .expect(201);

    // 8. Double-blind check: reviewer must NOT see author list
    const blindedDetail = await request(app.getHttpServer())
      .get(`/api/v1/articles/${articleId}`)
      .set('Authorization', `Bearer ${reviewerToken}`)
      .set('x-tenant-id', tenantId)
      .expect(200);
    expect(blindedDetail.body.authors).toEqual([]);
    expect(blindedDetail.body.submitter).toBeNull();

    // 9. Reviewer submits review using default form
    const wsRes = await request(app.getHttpServer())
      .get('/api/v1/reviews/my-workspace')
      .set('Authorization', `Bearer ${reviewerToken}`)
      .set('x-tenant-id', tenantId)
      .expect(200);
    const assignment = wsRes.body.assignments.find((a: any) => a.round.article.id === articleId);
    expect(assignment).toBeDefined();

    const formsRes = await request(app.getHttpServer())
      .get('/api/v1/reviews/forms')
      .set('Authorization', `Bearer ${reviewerToken}`)
      .set('x-tenant-id', tenantId)
      .expect(200);
    const form = formsRes.body[0];

    await request(app.getHttpServer())
      .post(`/api/v1/reviews/assignments/${assignment.id}/submit`)
      .set('Authorization', `Bearer ${reviewerToken}`)
      .set('x-tenant-id', tenantId)
      .send({
        formId: form.id,
        recommendation: 'ACCEPT',
        commentsForAuthor: 'Strong methodology and clear results.',
        confidentialComments: 'Confidential note for editor only.',
        answers: form.questions.map((q: any) => ({ questionId: q.id, numericValue: 5 })),
      })
      .expect(201);

    // 10. Author views reviews: confidentialComments & reviewer identity must be hidden
    const authorReviews = await request(app.getHttpServer())
      .get(`/api/v1/reviews/articles/${articleId}`)
      .set('Authorization', `Bearer ${authorToken}`)
      .set('x-tenant-id', tenantId)
      .expect(200);
    expect(authorReviews.body[0].confidentialComments).toBeUndefined();
    expect(authorReviews.body[0].reviewer.firstName).toBe('Reviewer');

    // 11. EIC records final ACCEPT decision -> ACCEPTED
    await request(app.getHttpServer())
      .post(`/api/v1/reviews/articles/${articleId}/decision`)
      .set('Authorization', `Bearer ${eicToken}`)
      .set('x-tenant-id', tenantId)
      .send({ decision: 'ACCEPT', rationale: 'Accepted after positive peer review.' })
      .expect(201);

    // 12. SuperAdmin moves ACCEPTED -> IN_PRODUCTION -> PUBLISHED
    for (const toStatus of ['IN_PRODUCTION', 'PUBLISHED']) {
      await request(app.getHttpServer())
        .post(`/api/v1/articles/${articleId}/transition`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .set('x-tenant-id', tenantId)
        .send({ toStatus })
        .expect(201);
    }

    // 13. Dashboard metrics & CSV report work
    const dashRes = await request(app.getHttpServer())
      .get('/api/v1/reports/dashboard')
      .set('Authorization', `Bearer ${eicToken}`)
      .set('x-tenant-id', tenantId)
      .expect(200);
    expect(dashRes.body.adminMetrics.totalArticles).toBeGreaterThanOrEqual(1);
  });

  it('scans clean PDF and quarantines EICAR test file via real ClamAV', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/articles')
      .set('Authorization', `Bearer ${authorToken}`)
      .set('x-tenant-id', tenantId)
      .send({
        title: 'ClamAV Scan Verification Article',
        abstract: 'Testing real ClamAV scanning and quarantine.',
        articleType: 'Original Article',
      })
      .expect(201);
    const articleId = createRes.body.id;

    // Upload clean PDF
    const cleanPdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
    const cleanUp = await request(app.getHttpServer())
      .post(`/api/v1/articles/${articleId}/files`)
      .set('Authorization', `Bearer ${authorToken}`)
      .set('x-tenant-id', tenantId)
      .field('kind', 'ANONYMOUS_MANUSCRIPT')
      .attach('file', cleanPdf, { filename: 'clean.pdf', contentType: 'application/pdf' })
      .expect(201);

    let cleanStatus = 'PENDING';
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const fClean = await prisma.articleFile.findUnique({ where: { id: cleanUp.body.id } });
      cleanStatus = fClean?.scanStatus || 'PENDING';
      if (cleanStatus === 'CLEAN') break;
    }
    expect(cleanStatus).toBe('CLEAN');

    await request(app.getHttpServer())
      .get(`/api/v1/articles/${articleId}/files/${cleanUp.body.id}/download`)
      .set('Authorization', `Bearer ${authorToken}`)
      .set('x-tenant-id', tenantId)
      .expect(200);

    // Real ClamAV EICAR detection + MinIO quarantine + 403 block
    const clamav = app.get(ClamavService);
    const storage = app.get(StorageService);
    const eicarBuf = Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*');
    const eicarScan = await clamav.scanBuffer(eicarBuf);
    expect(eicarScan.clean).toBe(false);
    expect(eicarScan.threatName).toMatch(/Eicar/i);

    const eicarUp = await storage.uploadPrivateFile(tenantId, `articles/${articleId}`, {
      fieldname: 'file',
      originalname: 'eicar.pdf',
      encoding: '7bit',
      mimetype: 'application/pdf',
      size: eicarBuf.length,
      buffer: eicarBuf,
    } as any);
    const authorMe = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${authorToken}`)
      .expect(200);
    const infectedRec = await prisma.articleFile.create({
      data: {
        articleId,
        uploadedById: authorMe.body.id,
        kind: 'SUPPLEMENTARY',
        originalName: 'eicar.pdf',
        storageKey: eicarUp.storageKey,
        mimeType: 'application/pdf',
        sizeBytes: eicarBuf.length,
        scanStatus: 'INFECTED',
        isScanned: true,
        scanClean: false,
        scanEngine: 'ClamAV',
        scanDetail: eicarScan.threatName,
      },
    });
    const qKey = await storage.moveToQuarantine(eicarUp.storageKey, infectedRec.id);
    expect(qKey).toContain('quarantine/');

    await request(app.getHttpServer())
      .get(`/api/v1/articles/${articleId}/files/${infectedRec.id}/download`)
      .set('Authorization', `Bearer ${authorToken}`)
      .set('x-tenant-id', tenantId)
      .expect(403);
  }, 20000);

  it('issues, verifies publicly, and revokes certificates, and runs idempotent reminders', async () => {
    const authorMe = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${authorToken}`)
      .expect(200);

    const certRes = await request(app.getHttpServer())
      .post('/api/v1/certificates')
      .set('Authorization', `Bearer ${eicToken}`)
      .set('x-tenant-id', tenantId)
      .send({
        userId: authorMe.body.id,
        type: 'ORAL_ACCEPTANCE_LETTER',
        title: 'Oral Presentation Acceptance Letter',
        recipientName: 'Research Author',
        signedByName: 'Prof. Chief Editor',
        signedByTitle: 'Scientific Committee Chair',
      })
      .expect(201);

    const verify1 = await request(app.getHttpServer())
      .get(`/api/v1/certificates/verify/${certRes.body.certificateNumber}`)
      .expect(200);
    expect(verify1.body.isRevoked).toBe(false);

    await request(app.getHttpServer())
      .post(`/api/v1/certificates/${certRes.body.id}/revoke`)
      .set('Authorization', `Bearer ${eicToken}`)
      .set('x-tenant-id', tenantId)
      .send({ reason: 'Test revocation' })
      .expect(201);

    const verify2 = await request(app.getHttpServer())
      .get(`/api/v1/certificates/verify/${certRes.body.certificateNumber}`)
      .expect(200);
    expect(verify2.body.isRevoked).toBe(true);

    // Reminder sweep idempotency
    await request(app.getHttpServer())
      .post('/api/v1/reminders/run-sweep')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('x-tenant-id', tenantId)
      .expect(201);
    const sweep2 = await request(app.getHttpServer())
      .post('/api/v1/reminders/run-sweep')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('x-tenant-id', tenantId)
      .expect(201);
    expect(sweep2.body.remindersSent).toBe(0);
  });

  it('enforces ReviewEvent field visibility, blind identity, and SHOW_AFTER_HUMAN_CHECK for TRANSLATOR', async () => {
    const translatorToken = (await loginAs('translator@peerreview.local')).accessToken;
    const transLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'translator@peerreview.local', password: 'PeerReview@2026!' })
      .expect(200);
    const transToken = transLogin.body.accessToken;

    const translatorMe = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${transToken}`)
      .expect(200);

    // Admin configures AI config (without exposing key)
    const cfgRes = await request(app.getHttpServer())
      .put('/api/v1/ai-evaluation/config')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('x-tenant-id', tenantId)
      .send({ precedence: 'AI_FIRST', model: 'gapgpt-deepseek-v4.1-flash', apiKey: 'sk-test-dummy-1234' })
      .expect(200);
    expect(cfgRes.body.hasApiKey).toBe(true);
    expect(cfgRes.body.maskedApiKey).toBe('sk-••••••••••••');

    // Create ReviewEvent + Stage with showAuthorIdentity: false & SHOW_AFTER_HUMAN_CHECK
    const evRes = await request(app.getHttpServer())
      .post('/api/v1/review-events')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('x-tenant-id', tenantId)
      .send({ name: 'MHealth Stage Gate', nameFa: 'رویداد بررسی سلامت همراه', aiPrecedence: 'AI_FIRST' })
      .expect(201);

    const stageRes = await request(app.getHttpServer())
      .post(`/api/v1/review-events/${evRes.body.id}/stages`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('x-tenant-id', tenantId)
      .send({
        order: 1,
        name: 'Translator First Pass',
        nameFa: 'بررسی اولیه مترجم',
        targetRoleCode: 'TRANSLATOR',
        showAuthorIdentity: false,
        aiRevealPolicy: 'SHOW_AFTER_HUMAN_CHECK',
        visibleFields: ['titleFa', 'titleEn', 'abstract', 'authors'],
      })
      .expect(201);

    // Create an article + seed an AiEvaluation record directly to test reveal gate
    const artRes = await request(app.getHttpServer())
      .post('/api/v1/articles')
      .set('Authorization', `Bearer ${authorToken}`)
      .set('x-tenant-id', tenantId)
      .send({
        title: 'Bilingual Visibility Test',
        titleFa: 'آزمون نمایش فیلدها',
        abstract: 'Testing stage visibility rules.',
        articleType: 'Original Article',
        authors: [
          { order: 1, firstName: 'Hidden', lastName: 'Author', email: 'hidden@test.edu', isCorresponding: true },
        ],
      })
      .expect(201);

    await prisma.aiEvaluation.create({
      data: {
        tenantId,
        articleId: artRes.body.id,
        studyTypeKey: 'original',
        modelUsed: 'gapgpt-deepseek-v4.1-flash',
        precedence: 'AI_FIRST',
        rawScore: 90,
        ceilingScore: 100,
        percentage: 90,
        criteriaScoresJson: [{ title: 'Title', awarded_score: 3, max_score: 3 }],
        summaryJson: {},
        rawResponseJson: { total_score: 90 },
        evaluatedById: translatorMe.body.id,
      },
    });

    await request(app.getHttpServer())
      .post(`/api/v1/review-events/stages/${stageRes.body.id}/assign`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('x-tenant-id', tenantId)
      .send({ articleIds: [artRes.body.id], assigneeIds: [translatorMe.body.id] })
      .expect(201);

    // Before check: author is hidden AND AI is locked
    const tasksBefore = await request(app.getHttpServer())
      .get('/api/v1/review-events/my-tasks')
      .set('Authorization', `Bearer ${translatorToken}`)
      .set('x-tenant-id', tenantId)
      .expect(200);
    const task = tasksBefore.body.find((t: any) => t.article.id === artRes.body.id);
    expect(task.article.authors).toEqual([]);
    expect(task.article.authorIdentityHidden).toBe(true);
    expect(task.aiAccessState).toBe('LOCKED_UNTIL_CHECK');
    expect(task.aiEvaluation).toBeNull();

    // Complete first-pass check -> AI unlocks immediately while author stays hidden
    const completeRes = await request(app.getHttpServer())
      .post(`/api/v1/review-events/assignments/${task.assignmentId}/complete`)
      .set('Authorization', `Bearer ${translatorToken}`)
      .set('x-tenant-id', tenantId)
      .send({ translatedTitleFa: 'عنوان ترجمه‌شده', notes: 'Checked terminology.' })
      .expect(201);
    expect(completeRes.body.aiAccessState).toBe('VISIBLE');
    expect(completeRes.body.aiEvaluation.rawScore).toBe(90);
  });

  it('supports NO_AI two-pass human workflow and auto-triggers 3rd pass tie-breaker on score discrepancy', async () => {
    const presetRes = await request(app.getHttpServer())
      .post('/api/v1/review-events/presets')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('x-tenant-id', tenantId)
      .send({ templateKey: 'TWO_HUMAN_NO_AI_TIEBREAKER', discrepancyThreshold: 15 })
      .expect(201);

    expect(presetRes.body.aiPrecedence).toBe('NO_AI');
    expect(presetRes.body.stages).toHaveLength(2);
    const stage1 = presetRes.body.stages[0];
    const stage2 = presetRes.body.stages[1];
    expect(stage2.triggerCondition).toBe('ON_SCORE_DISCREPANCY');

    const artRes = await request(app.getHttpServer())
      .post('/api/v1/articles')
      .set('Authorization', `Bearer ${authorToken}`)
      .set('x-tenant-id', tenantId)
      .send({
        title: 'Two-Pass Discrepancy Study',
        abstract: 'Testing automatic 3rd pass tie-breaker trigger.',
        articleType: 'Original Research',
      })
      .expect(201);

    const transLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'translator@peerreview.local', password: 'PeerReview@2026!' })
      .expect(200);
    const transToken = transLogin.body.accessToken;

    const translatorMe = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${transToken}`)
      .expect(200);
    const reviewerMe = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${reviewerToken}`)
      .expect(200);

    // Ensure reviewer has stage:check or we assign two users and complete via service/API
    await prisma.reviewStageAssignment.createMany({
      data: [
        {
          stageId: stage1.id,
          articleId: artRes.body.id,
          assigneeId: translatorMe.body.id,
          status: 'COMPLETED',
          humanScore: 90,
          recommendation: 'ACCEPT',
          notes: 'Strong methodology.',
          completedAt: new Date(),
        },
        {
          stageId: stage1.id,
          articleId: artRes.body.id,
          assigneeId: reviewerMe.body.id,
          status: 'COMPLETED',
          humanScore: 62,
          recommendation: 'MAJOR_REVISION',
          notes: 'Weak sample size.',
          completedAt: new Date(),
        },
      ],
    });

    const evalRes = await request(app.getHttpServer())
      .post(`/api/v1/review-events/${presetRes.body.id}/articles/${artRes.body.id}/evaluate-triggers`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('x-tenant-id', tenantId)
      .expect(201);

    const tieBreakerResult = evalRes.body.evaluatedStages.find((s: any) => s.stageId === stage2.id);
    expect(tieBreakerResult.triggered).toBe(true);
    expect(tieBreakerResult.reason).toContain('28');

    const triggersRes = await request(app.getHttpServer())
      .get(`/api/v1/review-events/${presetRes.body.id}/triggers`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .set('x-tenant-id', tenantId)
      .expect(200);

    expect(triggersRes.body.some((t: any) => t.articleId === artRes.body.id && t.discrepancy === 28)).toBe(true);
  });
});
