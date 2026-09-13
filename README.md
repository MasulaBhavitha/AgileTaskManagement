# Agile Task Management Platform (Kanban Board)

A Kanban-style task management web app built during the Infosys Springboard
Virtual Internship 6.0 (Batch 8, Feb–Apr 2026), featuring drag-and-drop task
boards, Firebase authentication, and real-time notifications.

## Features

- **Drag-and-drop Kanban board** (Angular CDK) — move tasks between columns
- **Firebase Authentication** — Google sign-in, email/password login, signup, and password reset
- **Task management** — create, edit, and delete tasks with priority levels and due dates
- **File attachments** — upload task attachments with file type and size validation
- **Column filtering** — filter tasks by priority, due month, or overdue status
- **Real-time notifications** — success, warning, and overdue task alerts
- **Data visualization** — task progress charts (Chart.js)
- **Dark mode** and responsive UI

## Tech stack

Angular 17, TypeScript, Firebase (Authentication), Angular CDK, Chart.js / ng2-charts

## Running locally

```bash
npm install
ng serve
```

Then open `http://localhost:4200`.

You'll need your own Firebase project config in `src/environments/environment.ts`
(see `environment.example.ts` for the required fields).

