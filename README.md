# 💼 AI Accounting SaaS Portfolio

## 🚀 Product Overview
A modern, full-stack AI-powered accounting SaaS platform for managing budgets, expenses, and financial summaries. Built for speed, security, and delightful UX, it leverages Supabase, Cloudflare, and the latest React ecosystem.

## ❓ Problem Solved
Manual accounting is error-prone, time-consuming, and lacks insights. This project automates expense classification, budget tracking, and summary reporting, empowering users with actionable financial intelligence.

## 🏗️ Solution Architecture
![Architecture Diagram](./architecture-diagram.png)

```mermaid
graph TD
  A[User Interface (React + Vite)] -->|API Calls| B(Supabase Backend)
  B -->|Database| C[(PostgreSQL)]
  B -->|Auth| D[Supabase Auth]
  A -->|SSR| E[Cloudflare Workers]
  E -->|API| B
  A -->|Static Assets| F[Cloudflare CDN]
  A -->|State Management| G[TanStack Query]
  A -->|UI Components| H[Radix UI, TailwindCSS]
```

## ✨ Features
- 🔐 Secure authentication (Supabase Auth)
- 📊 Budget & expense management
- 🤖 AI-powered expense classification
- 📈 Financial summary reports
- 🖥️ Responsive, modern UI (Radix UI, TailwindCSS)
- ⚡ Fast SSR & CDN delivery (Cloudflare)
- 🗂️ Multi-user support
- 📅 Calendar & chart visualizations

## 🔄 Workflow Explanation
1. User signs up/logs in via Supabase Auth
2. Adds budgets, expenses, and uploads receipts
3. AI classifies expenses and generates summaries
4. Users view dashboards, charts, and download reports

## 🛠️ Tech Stack
- **Frontend:** React, Vite, TypeScript, Radix UI, TailwindCSS
- **Backend:** Supabase (PostgreSQL, Auth, Edge Functions)
- **State:** TanStack Query, TanStack Router
- **Deployment:** Cloudflare Workers, CDN
- **Other:** ESLint, Prettier, Zod, Charting (Recharts)

## ⚙️ Installation Steps
1. `git clone <repo-url>`
2. `cd Front End/accounting-with-swathi-main`
3. `npm install`
4. Copy `.env.example` to `.env` and fill in values
5. `npm run dev` (for local dev)

## 🔑 Environment Variables
```
SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
SUPABASE_URL=YOUR_SUPABASE_URL
VITE_SUPABASE_PROJECT_ID=YOUR_SUPABASE_PROJECT_ID
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_VITE_SUPABASE_PUBLISHABLE_KEY
VITE_SUPABASE_URL=YOUR_VITE_SUPABASE_URL
```


## 🖼️ Project Explainer Images
<p align="center">
  <img src="./Project%20Explainer%20Image1.png" alt="Project Explainer Image 1" width="600"/>
</p>
<p align="center">
  <img src="./Project%20Explainer%20Image%202.png" alt="Project Explainer Image 2" width="600"/>
</p>

## 🖼️ Screenshots
| Dashboard | Budgets | Expenses | Summary |
|-----------|---------|----------|---------|
| ![Dashboard](Screenshots/Dashboard.png) | ![Budget](Screenshots/Budget.png) | ![Expense](Screenshots/Expense.png) | ![Summary](Screenshots/Summary.png) |

## 🎬 GIF Demo
![Demo](Screenshots/Dashboard.gif)

## 🚀 Deployment
- [Live Demo](https://your-deployment-link.com)

## 🗺️ Future Roadmap
- 🔄 Bank integration (Plaid, etc.)
- 📱 Mobile app
- 🧾 OCR for receipt scanning
- 🧠 More advanced AI insights
- 🌍 Multi-language support
- 🛡️ SOC2 compliance

## 👤 Creator Information
**Name:** Swathi Bijjala  
**LinkedIn:** [linkedin.com/in/swathibijjala](https://linkedin.com/in/swathibijjala)  
**Email:** swathibijjala@email.com

## 📄 License
MIT License. See [LICENSE](LICENSE) for details.
