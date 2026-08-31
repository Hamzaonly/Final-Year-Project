<div align="center">
  <img width="1200" height="475" alt="AURA project banner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# AURA - AI-based Unified Rehearsal Assistant

AURA is an AI-powered interview preparation application. It allows students to practise interviews, receive AI-generated questions and feedback, view performance analytics, and improve their communication skills.

## Requirements

Install the following before running the project:

- [Node.js](https://nodejs.org/) version 18 or newer
- npm (included with Node.js)
- A modern browser such as Google Chrome, Microsoft Edge, or Firefox
- A [Google Gemini API key](https://aistudio.google.com/app/apikey)
- A camera and microphone for interview practice features

You can check whether Node.js and npm are installed by running:

```bash
node --version
npm --version
```

## Run the Project Locally

### 1. Download the project

Clone the GitHub repository and open its folder:

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
cd YOUR_REPOSITORY
```

If you downloaded the project as a ZIP file, extract it and open the extracted folder in a terminal instead.

### 2. Install dependencies

```bash
npm install
```

This may take a few minutes the first time.

### 3. Create the environment file

Make a copy of `.env.example` and name the copy `.env`.

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

On macOS or Linux:

```bash
cp .env.example .env
```

Open `.env` and replace the example Gemini key with your real key:

```env
GEMINI_API_KEY="paste_your_gemini_api_key_here"
```

Do not share your Gemini API key or upload the `.env` file to GitHub. The project's `.gitignore` already excludes environment files.

### 4. Start the application

```bash
npm run dev
```

After the server starts, open the following address in your browser:

```text
http://localhost:3000
```

Allow camera and microphone access when the browser asks for permission.

To stop the server, press `Ctrl + C` in the terminal.

## Firebase Setup

The project already contains its public Firebase web configuration, so students can start the main application without changing it.

Firebase Admin credentials are only needed for server-side admin and credit-management features. If you need those features:

1. Open Firebase Console.
2. Go to **Project settings > Service accounts**.
3. Generate a new private key.
4. Save the downloaded file in the project folder as `serviceAccountKey.json`.
5. Make sure `.env` contains:

```env
FIREBASE_PROJECT_ID="ai-interviewer-bbd0f"
FIREBASE_SERVICE_ACCOUNT_PATH="./serviceAccountKey.json"
```

Never upload `serviceAccountKey.json` to GitHub. It is already excluded by `.gitignore`.

## Useful Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Check for TypeScript errors |
| `npm test` | Run the automated tests |
| `npm run clean` | Remove generated files |

## Common Problems

### `npm` is not recognized

Install Node.js, close the terminal, and open it again.

### Gemini features do not work

Check that:

- The file is named exactly `.env`.
- `GEMINI_API_KEY` contains a valid key.
- You restarted the server after editing `.env`.

### Camera or microphone does not work

Allow camera and microphone access in the browser settings. Media access works on `localhost` or on a deployed website using HTTPS.

### Port 3000 is already in use

Close the other program using port 3000, then run `npm run dev` again.

## AI Studio Version

The original application can also be viewed in [Google AI Studio](https://ai.studio/apps/fa857dfc-0b5f-49b7-815d-a1f36903ba31).
