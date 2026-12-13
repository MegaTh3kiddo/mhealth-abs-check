# Installation & Deployment Guide

## 1. Prerequisites
- Docker & Docker Compose v2+
- Or Node.js 22+ & PostgreSQL 16 + Redis 7 + MinIO

## 2. Quick Start with Docker Compose
```bash
cp .env.example .env
docker compose up -d --build
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:4000/api/v1`
- Swagger OpenAPI Docs: `http://localhost:4000/api/docs`
- MinIO Console: `http://localhost:9001`

## 3. Local Development Setup
```bash
# 1. Start infrastructure containers
docker compose up -d postgres redis minio

# 2. Backend setup, migration, and seed
cd backend
cp ../.env.example .env
npm install
npx prisma migrate deploy
npm run prisma:seed
npm run start:dev

# 3. Frontend setup
cd ../frontend
npm install
npm run dev
```

## 4. Development Test Accounts (Password: `PeerReview@2026!`)
| Role | Email |
|---|---|
| Super Admin | `superadmin@peerreview.local` |
| Journal / Conference Admin | `admin@peerreview.local` |
| Editor-in-Chief | `eic@peerreview.local` |
| Associate Editor | `editor@peerreview.local` |
| Technical Editor | `tech@peerreview.local` |
| Reviewer | `reviewer@peerreview.local` |
| Author | `author@peerreview.local` |
