# Curri Frontend

A modern, professional CV/Resume builder application built with Next.js, TypeScript, and Material-UI. Curri provides users with a clean, intuitive interface to create, manage, and customize their professional CVs.

## 🎨 Design System

Curri features a comprehensive, modern design system with:

- **Clean & Professional UI**: Minimal design focused on readability and usability
- **Centralized Theme System**: 30+ MUI component overrides for consistency
- **Modern Typography**: Inter font family with optimized spacing and hierarchy
- **Professional Color Palette**: Curry gold accent with neutral backgrounds
- **Responsive Design**: Mobile-first approach with consistent breakpoints

### Theme Features
- ✨ **Modern Professional Appearance**: Clean, sleek, and business-appropriate
- 🎨 **Comprehensive Component Coverage**: Styled overrides for all MUI components
- 📱 **Responsive Utilities**: Consistent breakpoint behavior
- 🌓 **Light/Dark Mode Support**: Complete theme-aware styling
- 🔧 **Developer-Friendly**: Extensive utilities and patterns for easy development

See [styles/README.md](./styles/README.md) for detailed documentation.

## 🚀 Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## 🛠️ Tech Stack

- **Framework**: Next.js 14+ (App Router)
- **Language**: TypeScript
- **UI Library**: Material-UI (MUI) v5
- **Styling**: Centralized theme system with comprehensive component overrides
- **Fonts**: Inter (primary), with system font fallbacks

### Running Locally for Paddle Development

To test Paddle webhooks locally, you need to expose both the frontend and backend to the internet:

1.  **Expose Frontend:**
    ```bash
    # In the /frontend directory
    npx cloudflared tunnel --url http://localhost:3000
    ```

2.  **Expose Backend:**
    ```bash
    # In the /backend directory
    lt --port 1234 --subdomain your-chosen-subdomain
    ```

3.  **Configure Paddle:**
    Update the webhook notification URL in your Paddle (Test) Dashboard to point to your localtunnel URL: `https://your-chosen-subdomain.loca.lt/api/v1/paddle/webhook`.
