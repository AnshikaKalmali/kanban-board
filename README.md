# 🚀 Kanban Board for Task Management

A full-stack, real-time Kanban board. Teams organize tasks across **Pending → In
Progress (Processing) → Completed (Done)** columns with drag-and-drop, collaborate
live over WebSockets, and track productivity on an analytics dashboard.

## Tech stack

| Layer      | Technology                                                                |
| ---------- | ------------------------------------------------------------------------- |
| Backend    | Node.js, Express, Socket.io, Prisma ORM, PostgreSQL, JWT (bcrypt), Zod    |
| Frontend   | React, Redux Toolkit, Tailwind CSS, @hello-pangea/dnd, Recharts, Vite     |
| Auth       | JWT Bearer tokens, role-based access (Admin / Member per workspace)       |

## Features

- **JWT auth** — register / login, token stored client-side, sent as `Bearer`.
- **Workspaces + roles** — create workspaces, invite members, Admin vs Member.
- **Drag-and-drop board** — three columns, positions persisted in PostgreSQL.
- **Rich tasks** — rich-text description, priority, due date, assignee, subtasks, comments.
- **Real-time** — Socket.io broadcasts `task_created` / `task_updated` / `task_deleted`
  to everyone in the workspace room; the Redux store updates with no refresh.
- **Analytics** — summary tiles (total / completed / pending / overdue / completion %),
  a line chart of tasks completed over time, and a pie chart of distribution by assignee.

## Project layout

```
kanban-board/
├─ server/        Express + Socket.io + Prisma API
│  ├─ prisma/     schema.prisma, seed.js
│  └─ src/        routes, services, middleware, socket
├─ client/        React + Redux Toolkit + Tailwind (Vite)
│  └─ src/        store (slices), components, api, socket
└─ docker-compose.yml   optional local PostgreSQL
```

---

## Setup — step by step

> You develop on **Windows / PowerShell**. Commands below say which shell to run them in.
> The server itself is cross-platform; on a Linux production box those same `npm`
> commands run in **bash**.

### 1. Start PostgreSQL

**Option A — Docker (easiest).** Run in **PowerShell** from the project root:

```powershell
docker compose up -d
```

This starts Postgres on `localhost:5432` with user `postgres`, password `postgres`,
database `kanban`.

**Option B — existing PostgreSQL.** Create a database and note your connection string.

### 2. Configure and run the backend

Run in **PowerShell**:

```powershell
cd server
Copy-Item .env.example .env
```

Open `server/.env` and set `DATABASE_URL` (the Docker default already matches Option A)
and a strong `JWT_SECRET`. Then:

```powershell
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run seed        # optional: demo users + sample tasks
npm run dev
```

The API + WebSocket server starts on **http://localhost:4000**.
Seed logins: `admin@kanban.dev` / `password123` and `member@kanban.dev` / `password123`.

### 3. Run the frontend

Open a **second PowerShell window**:

```powershell
cd client
Copy-Item .env.example .env   # VITE_API_URL defaults to http://localhost:4000
npm install
npm run dev
```

Open **http://localhost:5173**. Register an account (or use a seeded login), create a
workspace, and start adding tasks. Open the app in two browser windows to see the
real-time updates.

---

## API reference

All protected routes require `Authorization: Bearer <token>`.

| Method | Endpoint                                   | Description                          |
| ------ | ------------------------------------------ | ------------------------------------ |
| POST   | `/api/auth/register`                       | Register → `{ token, user }`         |
| POST   | `/api/auth/login`                          | Login → `{ token, user }` or 401     |
| GET    | `/api/auth/me`                             | Current user                         |
| POST   | `/api/workspaces`                          | Create workspace (creator = Admin)   |
| GET    | `/api/workspaces`                          | Workspaces the caller belongs to     |
| GET    | `/api/workspaces/:id`                      | One workspace + members              |
| GET    | `/api/workspaces/:id/members`              | List members                         |
| POST   | `/api/workspaces/:id/invite`               | Invite a user (Admin only)           |
| PUT    | `/api/workspaces/:id/members/:userId`      | Change a member's role (Admin only)  |
| GET    | `/api/workspaces/:id/tasks`                | All tasks in the workspace           |
| POST   | `/api/workspaces/:id/tasks`                | Create a task                        |
| GET    | `/api/workspaces/:id/analytics`            | Aggregated statistics                |
| GET    | `/api/tasks/:id`                           | One task                             |
| PUT    | `/api/tasks/:id`                           | Update fields and/or move (status+order) |
| DELETE | `/api/tasks/:id`                           | Delete a task                        |
| POST   | `/api/tasks/:id/subtasks`                  | Add a subtask                        |
| PUT    | `/api/tasks/:taskId/subtasks/:subtaskId`   | Toggle / rename a subtask            |
| DELETE | `/api/tasks/:taskId/subtasks/:subtaskId`   | Delete a subtask                     |
| POST   | `/api/tasks/:id/comments`                  | Add a comment                        |
| DELETE | `/api/tasks/:taskId/comments/:commentId`   | Delete your own comment              |

### WebSocket events

Clients send `workspace:join` / `workspace:leave` with a workspace id (server verifies
membership before joining the room). The server emits to the workspace room:
`task_created`, `task_updated`, `task_deleted`.

---

## Design notes (how the edge cases are handled)

- **Concurrent moves / no duplicate `order`.** `PUT /api/tasks/:id` runs inside a Prisma
  transaction that splices the task into the destination column and **reindexes the whole
  column 0..n** (and the source column when the status changes). Order indices stay
  contiguous and unique even if two users move tasks at once — last write reindexes cleanly.
- **Unauthorized access → 403.** Every workspace/task route checks `WorkspaceMember`
  membership; non-members get `403 Forbidden`. Admin-only actions (invite, role change)
  additionally require the Admin role.
- **Overdue tasks.** Analytics compares each task's stored **UTC** `dueDate` against the
  current time and counts it overdue only when it is **not** already `Done`.
- **Data model note.** The brief lists `User.role`; to support belonging to multiple
  workspaces with per-workspace permissions, roles are enforced through a
  `WorkspaceMember` join table (keeping a global `User.role` too). `assigneeId` was added
  to `Task` so the dashboard's "distribution by assignee" pie chart has data.

## Production deploy (outline)

On the server (**bash**): set `DATABASE_URL`, `JWT_SECRET`, `CLIENT_ORIGIN` as env vars,
then `npm ci && npx prisma migrate deploy && npm start` for the API. Build the client with
`npm ci && npm run build` and serve `client/dist` from any static host / reverse proxy,
pointing `VITE_API_URL` at the API's public URL.
