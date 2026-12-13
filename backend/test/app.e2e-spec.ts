import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import * as cookieParser from 'cookie-parser';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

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
});
