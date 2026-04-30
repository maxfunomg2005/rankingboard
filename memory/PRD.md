# Rector Stipend Portal — PRD

## Original Problem Statement
Build a web application called "Rector Stipend Portal" for a university. The rector rewards the most well-rounded students each semester with a monthly stipend. Students ranked on a live leaderboard across four categories (Academic 40 / Social 25 / Sports 20 / Online Courses 15 = 100 pts). Top 3 podium, Top 10 nominated, Ranks 21+ see only their rank (other students' stats hidden / names anonymized). Three roles: Student, Admin, Super Admin.

## Architecture
- **Backend**: FastAPI (single `server.py` with `/api` prefix), MongoDB via Motor, Emergent Object Storage for certificate uploads, Emergent-managed Google OAuth for auth (session_token in httpOnly cookie, 7 day expiry).
- **Frontend**: React 19 + CRACO, React Router v7, Shadcn UI, Tailwind, Recharts, Phosphor + lucide-react icons. Syne (headings) + DM Sans (body). Deep navy (#0a1628) + gold (#d4a017) palette.
- **Data models**: users, user_sessions, semesters, scores, grades, submissions, notifications, announcements, criteria, sync_log.

## Core Requirements (Static)
- Scoring: academic auto from GPA (4.0→40, 3.5–3.9→30, 3.0–3.4→20, <3.0→10), other three categories admin-approved with per-category caps.
- Ranks 21+ anonymized (initial + lastname, stats hidden) except the logged-in student's own row.
- Submission deadline enforced. Admin cannot approve own submission.
- First Google sign-in becomes superadmin; subsequent default to student.

## User Personas
- **Student**: uploads achievements, tracks rank, views own stats.
- **Admin (staff)**: reviews submissions (approve/reject+reason+pts), manages students, triggers grade sync, views reports.
- **Super Admin (rector's office)**: edits criteria, manages user roles, posts announcements.

## What's Implemented (Feb 2026)
### Auth & Infra
- Emergent Google OAuth (/api/auth/session, /api/auth/me, /api/auth/logout), httpOnly cookie + Bearer support, ProtectedRoute with role gating.
- Emergent object storage: init on startup, /api/files/{path} serves certificates.
- Auto-seed on startup: 40 students across 6 faculties + 1 admin + 1 superadmin + 2 semesters + grades + scores + sample submissions.

### Student Portal
- Dashboard: hero with rank / total score / points-to-top-10 + progress bar, 4 score cards, recent activity, tips, quick upload.
- Leaderboard: asymmetric bento podium (rank 1 dominant navy card with gold ring + category bars, ranks 2 & 3 side cards), full sortable table with filter tabs, semester selector, "YOU" badge and gold nomination border, anonymization for ranks 21+.
- Upload: category cards, dynamic achievement type dropdown per criteria, drag/drop file upload, points guide.
- My Submissions: filter tabs, status pills, rejection reason display, estimated vs earned points.
- Grades: GPA card + subjects table + academic points mapping.
- Profile: editable phone, read-only academic info.
- Notifications: bell popover + full page, unread badge, mark-all-read.

### Admin Panel
- Dashboard summary stats, recent submissions, top 10 snapshot.
- Review Submissions: filters (status / category / search), modal with file preview (image inline / PDF link), adjustable points, approve / reject with mandatory reason, notifications to student, auto score+rank recompute.
- Student Management: searchable table, activate/deactivate.
- Grade Sync: run full mock sync, history log.
- Reports: score distribution histogram, category averages, faculty comparison, top nominees — all via Recharts.

### Super Admin
- Criteria editor (per-type points, per-category caps).
- User management (role change, activate).
- Announcements (create / delete / urgent banner shown app-wide).

## Testing Status
- **Backend**: 36/36 pytest tests passing (100%).
- **Frontend**: Playwright smoke across login / dashboard / leaderboard / upload / admin review / super admin / notifications / logout — all pass.

## Prioritized Backlog (P0 / P1 / P2)
- **P1**: bulk approve/reject selection, "request more info" flow, CSV/PDF export of reports, email notifications, resubmit flow for rejected items (partial — currently open-ended).
- **P1**: Student profile score-history chart + badges, historical grades tab.
- **P2**: Multi-semester analytics, real grade-system API integration, admin audit log, password reset/session management UI.
- **P2**: Accessibility audit (APCA contrast check on gold text), mobile responsive polish on admin tables.

## Next Tasks
- Ship to user for review; collect feedback on visual tone and missing flows before expanding scope.
