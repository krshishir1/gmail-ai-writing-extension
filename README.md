# Gmail AI writing assistant

A powerful AI-driven Gmail extension designed to enhance your email drafting and editing experience. It integrates directly into the Gmail interface, providing seamless AI assistance to help you write better emails, faster.

## Features

- **AI Bubble Menu**: Select any text in your Gmail compose window to instantly simplify, improve, rewrite, shorten, or lengthen it. You can also provide custom instructions.
- **Draft Assistant**: A dedicated AI assistant in the Gmail toolbar to help you generate full email drafts from simple prompts.
- **Context-Aware Replies**: (Coming Soon) Intelligent suggestions for replying to email threads.

## Tech Stack

### Backend
- **Node.js & Express**: Fast and minimalist web framework.
- **AWS Bedrock**: Leverages high-performance foundation models (like Claude) for AI inference.
- **Dotenv**: For environment variable management.
- **CORS**: Securely handles requests from the Chrome extension.

### Extension
- **React & TypeScript**: Robust frontend development with type safety.
- **Vite**: Ultra-fast build tool and development server.
- **Tailwind CSS**: Modern utility-first CSS framework for styling.
- **Framer Motion**: Smooth animations and transitions.
- **Lucide React**: Clean and consistent iconography.
- **Chrome Extension API (MV3)**: Built with the latest manifest version for security and performance.

## Getting Started

### Prerequisites
- Node.js (v18 or higher)
- Yarn or NPM
- AWS Credentials (with access to Bedrock)

### Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   yarn install
   ```
3. Create your `.env` file from the example:
   ```bash
   cp .env.example .env
   ```
4. Fill in your AWS credentials and other variables in `.env`.
5. Start the development server:
   ```bash
   yarn dev
   ```

### Extension Setup
1. Navigate to the extension directory:
   ```bash
   cd extension
   ```
2. Install dependencies:
   ```bash
   yarn install
   ```
3. Build the extension:
   ```bash
   yarn build
   ```
   This will generate a `dist` folder.
4. Load the extension in Chrome:
   - Open Chrome and go to `chrome://extensions/`.
   - Enable "Developer mode" in the top right.
   - Click "Load unpacked".
   - Select the `activate-fellow/extension/dist` folder.

## Usage
1. Open Gmail and click on "Compose".
2. **Draft Assistant**: Look for the Sparkles icon in the bottom toolbar (next to "More options") to generate a new draft.
3. **AI Bubble Menu**: Highlight any text you've written to see the AI editing menu appear above your selection.
