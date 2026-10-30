# Curri - The AI-Powered Career Platform & CV Builder

**Curri** is a next-generation, AI-driven platform designed to empower professionals by transforming the entire job application lifecycle. It goes beyond traditional resume builders, offering an intelligent, conversational interface and a suite of powerful tools to create, tailor, and manage professional documents and job applications seamlessly.

[![Build and Test Develop](https://github.com/G-Gabs/TalentCV/actions/workflows/build-test-develop.yml/badge.svg?branch=develop)](https://github.com/G-Gabs/TalentCV/actions/workflows/build-test-develop.yml)

## ✨ Key Features

Curri integrates cutting-edge technology to provide a unique and powerful user experience:

- **🤖 AI-Powered CV Agent**: Engage with a conversational AI to build your profile, analyze job descriptions, extract key skills, and receive suggestions for tailoring your CV content to specific roles.
- **📄 Dynamic Profile Management**: Your profile is a structured database of your career. Add, edit, and manage sections like work experience, education, skills, and projects with ease. The system supports versioning and conflict resolution for generated content.
- **🎨 Advanced Template & Style Editor**: Choose from a variety of professional templates and customize every detail. The inline style editor provides granular control over fonts, colors, spacing, and layout, with changes reflected in a live preview.
- **💼 Job Application Tracking**: Manage your job applications from start to finish. Link CVs to specific job posts, track their status, and keep all related documents organized.
- **💳 Integrated Billing & Subscriptions**: Manage your subscription, purchase credits, and view transaction history directly within the platform, powered by a secure Lemon Squeezy integration.
- **🚀 Interactive Onboarding & Tutorials**: A guided tour and interactive tutorial system (using Joyride) helps new users get acquainted with the platform's powerful features quickly.
- **📱 Fully Responsive Design**: A mobile-first design ensures a seamless experience across all devices, from desktop to mobile.

## 🛠️ Tech Stack

Curri is built on a modern, robust, and scalable technology stack:

- **Framework**: [Next.js](https://nextjs.org/) 14+ (App Router)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **UI Library**: [Material-UI (MUI)](https://mui.com/) v5 with a comprehensive, theme-based design system.
- **State Management**: [Zustand](https://github.com/pmndrs/zustand) for client-side state and [SWR](https://swr.vercel.app/) for data fetching and caching.
- **Authentication**: [Auth0](https://auth0.com/) for secure and reliable user authentication.
- **Payments**: [Lemon Squeezy](https://www.lemonsqueezy.com/) for subscription and billing management.
- **Testing**: [Jest](https://jestjs.io/) & [React Testing Library](https://testing-library.com/) for unit and integration testing.
- **CI/CD**: [GitHub Actions](https://github.com/features/actions) for automated linting, building, and testing on the `develop` branch.
- **Deployment**: Containerized with [Docker](https://www.docker.com/).

## 🚀 Getting Started

To run the Curri frontend locally, follow these steps:

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/G-Gabs/TalentCV.git
    cd TalentCV/frontend
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Set up environment variables:**
    Copy the template, which lists every variable the app reads:
    ```bash
    cp .env.local.example .env.local
    ```
    The app talks to the backend at `NEXT_PUBLIC_API_URL`, and signs users in
    through Auth0, so those values need to be filled in before login will work.

4.  **Run the development server:**
    ```bash
    npm run dev
    ```

The application will be available at [http://localhost:3000](http://localhost:3000).

### Testing Lemon Squeezy Webhooks Locally

To test Lemon Squeezy webhooks, you need to expose your local development server to the internet. We recommend using [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/tunnel-guide/) or a similar tunneling service.

1.  **Expose Frontend:**
    ```bash
    # In the /frontend directory
    npx cloudflared tunnel --url http://localhost:3000
    ```

2.  **Expose Backend (if running separately):**
    ```bash
    # In the /backend directory
    # Follow instructions for your backend tunneling service
    ```

3.  **Configure Lemon Squeezy:**
    Update the webhook notification URL in your Lemon Squeezy dashboard to point to the public URL provided by your tunneling service.

## 🎨 Design Rules

Before building or changing UI, read [docs/DESIGN.md](docs/DESIGN.md): the theme tokens, the shared components in `components/ui/`, the page patterns, and the interaction rules every page follows. In development, `/dev/ui` renders every component and pattern with sample data.

## 📁 Project Structure

The project follows a feature-driven structure, organized for clarity and scalability within the Next.js App Router paradigm.

```
frontend/
├── app/                  # Next.js App Router: pages, layouts, and route handlers
├── components/           # Reusable React components, organized by feature/domain
│   ├── common/           # Global components (Navbar, Footer, etc.)
│   ├── dashboard/        # Components for the main user dashboard
│   │   ├── chat/         # AI Agent chat interface components
│   │   ├── cv-management/# CV list and management components
│   │   └── profile/      # User profile editing components
│   └── landing/          # Components for the public-facing landing page
├── hooks/                # Custom React hooks
├── lib/                  # Core library functions, API clients, and utilities
├── store/                # Zustand state management stores
├── styles/               # Global styles and MUI theme configuration
├── types/                # TypeScript type definitions
└── ...                   # Config files (Next.js, Jest, TypeScript, etc.)
```