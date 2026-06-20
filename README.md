# Spam Filter Dashboard

A full-stack web application for detecting and analyzing spam messages using a custom Naive Bayes classifier.

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```

3. Open your browser to `http://localhost:3000`

## Architecture

This application is built with:
- **Frontend**: React 19, Vite, Tailwind CSS 4, and Recharts for dynamic visualizations.
- **Backend**: Express.js server in Node.js (via `tsx`).
- **Logic**: Custom Naive Bayes classification logic supporting dynamic vocabulary learning, true positive/false positive rate computation, confusion matrices, and ROC curves.

## Commands

- `npm run dev` - Starts the full-stack app (React client via Vite middleware + Express backend) simultaneously.
- `npm run build` - Builds both the React frontend and compiles the Express server to a standalone bundle.
- `npm run start` - Runs the compiled production version.
