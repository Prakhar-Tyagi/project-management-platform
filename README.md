# Project Management Platform

A lightweight, production-oriented Project Management Platform inspired by Jira and Trello, featuring JWT authentication, Policy-Based Access Control (PBAC), project and task management, and an analytics dashboard.

## Planned Tech Stack

- **Backend:** FastAPI, Python, SQLAlchemy 2.0, Alembic, Pydantic v2
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, React Query, `react-hook-form` + `zod`
- **Database:** SQLite (initial local development), PostgreSQL (production / Docker)
- **Authentication & Authorization:** JWT (access + refresh tokens) and a separated Policy-Based Access Control (PBAC) layer (`policies.json`)
- **DevOps:** Docker, Docker Compose, GitHub Actions CI
