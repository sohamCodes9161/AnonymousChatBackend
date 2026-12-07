
# Journal App — Frontend

A modern, multi-theme personal journaling, task execution, and behavioral analytics web application built with **React 19**, **Vite**, **Tailwind CSS**, and **Recharts**. Designed with a feature-sliced architecture and dynamic CSS variable theming.

---

## ✨ Key Features

### 📖 Rich-Text Journaling (`features/journal`)
- **Block-Based WYSIWYG Editor:** Built on [TipTap v3](https://tiptap.dev/) with support for text alignment, highlights, underlines, custom inline emojis, and image uploads.
- **Resilient Draft Management:** Automatic local draft persistence (`draftStorage/`) with crash/reload recovery banners and dialogs (`DraftRecoveryBanner`, `DraftRecoveryDialog`).
- **Mood & Reflection Tracking:** Integrated feeling/mood tagging (`FeelingSelector`) and guided reflection prompts (`JournalReflectionHelper`).
- **Per-Entry Visual Themes:** Custom journal paper/entry themes alongside global workspace themes.

### ✅ Intentional Task Management (`features/todos`)
- **Spatial & Temporal Organization:** Categorize tasks across execution horizons (*Today*, *This Week*, *Later*) and pin high-priority *North Star* items.
- **Full CRUD & Filtering:** Create, inspect, update, and filter tasks with schema validation powered by **Zod** and **React Hook Form**.

### 📊 Workspace Insights & Behavioral Analytics (`features/analytics`)
- **Core Performance Drivers:**
  - **North Star Focus:** Radial progress gauge tracking completion accuracy on pinned priority items.
  - **Intention Lifespan:** Measures average turnaround time (in days) from task creation to completion.
  - **Dominant Resonance:** Identifies baseline emotional state across journal entries.
- **Cognitive Overhead (`SpatialBurden`):** Interactive Recharts donut chart visualizing active workload distribution across *Today*, *Week*, and *Later*.
- **Execution Velocity Map (`ExecutionVelocityChart`):** Interactive area trendline tracking daily task clearance with period averages and journal-day markers.
- **Consistency & Emotional Resonance (`TimelineMatrix`):**
  - **Mood vs. Execution Correlation:** Interactive grouped bar chart comparing logged moods against completed tasks; clicking a mood bar filters matching days below.
  - **Adaptive Calendar Matrix:** Displays rich daily cards in **7-Day** view and switches to a compact 30-day activity heatmap in **30-Day** view, with direct click-through to that date's journal entry.

### 🎨 Dynamic Multi-Theme Engine (`theme/` & `design/`)
- Instant runtime theme switching without page reloads via CSS custom properties (`applyTheme.js`), supporting:
  - **Midnight Ink** (Dark)
  - **Sky Breeze** (Light)
  - **Sage Garden**
  - **Sakura Mist**

### 🔐 Authentication & Routing (`features/auth` & `routes/`)
- Protected and public-only route guards (`ProtectedRoutes`, `PublicOnlyRoutes`) built on **React Router v7**.
- Axios interceptor layer (`services/api.js`, `authEvents.js`) with cookie/credential support and automatic session cleanup.

---

## 🛠️ Tech Stack

| Category | Technologies |
| :--- | :--- |
| **Core** | React 19, Vite 8, React Router DOM v7 |
| **Styling & Motion** | Tailwind CSS v3, Framer Motion v12, Lucide React, React Icons |
| **Data & State** | TanStack React Query v5, Axios |
| **Forms & Validation** | React Hook Form v7, Zod v4, `@hookform/resolvers` |
| **Rich Text Editor** | TipTap v3 (`starter-kit`, `image`, `highlight`, `underline`, `text-align`, `bubble-menu`, `character-count`) |
| **Data Visualization** | Recharts |
| **Notifications & Utils** | React Hot Toast, `date-fns`, `clsx` |

---

## 📁 Project Structure

```text
frontend/src/
├── api/                  # Shared API helpers
├── assets/               # Static media and icons
├── components/           # Reusable UI primitives & layout shells
│   ├── feedback/         # Fullscreen loaders & status states
│   ├── forms/            # FormField, FormLabel, FormError
│   ├── navigation/       # Navbar, Sidebar, MobileNav, NotificationHub
│   ├── settings/         # Global ThemeSelector
│   └── ui/               # Card, Button, Input, Surface, Stack, Typography
├── design/               # Design tokens (motion, radius, shadows, spacing, typography)
├── features/             # Domain-isolated feature modules
│   ├── analytics/        # Workspace Insights, Recharts visualizations & motion variants
│   ├── auth/             # Login, Register, AuthProvider, Zod schemas
│   ├── journal/          # TipTap editor, draft recovery, mood selector, journal feed
│   └── todos/            # Task creation, filtering, detail views
├── layouts/              # AppLayout, DashboardLayout, AuthLayout, PublicLayout
├── pages/                # Route-level page entry points
├── providers/            # TanStack QueryProvider
├── routes/               # AppRoutes, ProtectedRoutes, PublicOnlyRoutes
├── services/             # Axios instance & auth event emitters
├── styles/               # Global CSS, variables, editor & scrollbar styles
├── theme/                # ThemeProvider, applyTheme, and theme definitions
└── utils/                # Classname merging (`cn.js`) and general helpers

```

---

## 🚀 Getting Started

### Prerequisites

* **Node.js** `>= 18.x`
* **npm** `>= 9.x`
* Running backend API server (defaulting to `/api` endpoints for auth, journals, todos, and `/api/analytics`)

### Installation

1. **Navigate to the frontend directory:**
```bash
cd frontend

```


2. **Install dependencies:**
```bash
npm install

```


*(If npm reports a peer-dependency warning with React 19, run `npm install --legacy-peer-deps`.)*
3. **Configure environment variables:**
Create a `.env` file in `frontend/` (if not already present) and point it to your backend API:
```env
VITE_API_BASE_URL=http://localhost:5000/api

```


4. **Start the development server:**
```bash
npm run dev

```



---

## 📜 Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Vite local development server with Hot Module Replacement (HMR) |
| `npm run build` | Compiles and bundles the application for production into `dist/` |
| `npm run preview` | Previews the production build locally |
| `npm run lint` | Runs ESLint across all source files |
| `npm run format` | Formats codebase files using Prettier |

---

## 🌐 Deployment

The frontend is configured for static hosting platforms such as **Vercel** (`https://journal-app-frontend-two.vercel.app`). Ensure `VITE_API_BASE_URL` and CORS credentials (`withCredentials: true`) are properly configured between your frontend deployment and backend API server.
