# SIKE — Frontend Prototype

Frontend-only prototype of **SIKE**, a virtual AI company management interface combining an interactive isometric office (20 employees, 5 social server stations), a modular desktop control center, and a mobile owner control centre.

## Scope & Demonstration Notice

- **Budget target:** ₹0 (frontend-only prototype)
- **Not included:** Authentication, login/registration, databases, Firestore/Firebase, real AI calls, live social media APIs, Telegram integration, payment systems, or production secrets.
- **Data policy:** All operational numbers, tasks, approvals, sub-agents, competitor entries, and messages are clearly labeled demonstration data stored locally in browser state (with layout preferences persisted in `localStorage`).

## Structure

- `src/types/sike.ts` — Shared TypeScript interfaces.
- `src/data/employees.ts` — Single central registry of exactly 20 employees (`E01`–`E20`).
- `src/data/socialServers.ts` — Single registry of the 5 approved social platform server stations (`YouTube`, `Instagram`, `TikTok`, `Facebook`, `X`).
- `src/data/demoData.ts` — Sample tasks, activities, approvals, sub-agents, competitors, skills, training modules, research notes, messages, and panel defaults.
- `src/services/sikeServices.ts` — Integration-ready local service boundaries.
- `src/state/SikeContext.tsx` — React Context state and `localStorage` preference persistence.
- `src/components/office/` — Interactive isometric SVG office (`SikeOffice.tsx`) and server station inspector.
- `src/components/dashboard/` — Modular drag/reorder/resize/minimize/maximize dashboard and `Manage Panels` modal.
- `src/components/employees/` — Employee directory, profile drawer, and full 7-tab workspace.
- `src/components/views/` — Central Brain simulation, Tasks (List/Board), Approvals, Activity, Reports, Competitor Intel, Training, Skills, Research, Communication, AI & Tools Manager, and Settings.
- `src/components/mobile/` — Dedicated mobile-first owner control centre with bottom navigation (`Home`, `Office`, `Employees`, `Tasks`, `Menu`).
- `src/components/navigation/` — Global `⌘K` search and simulated command modal.

## Scripts

- `npm run dev` — Start development server on port 3000.
- `npm run build` — Production Vite build.
- `npm run lint` — TypeScript type check (`tsc --noEmit`).
