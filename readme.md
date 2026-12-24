# AI Study Assistant

A web app that turns study notes into summaries, flashcards, quizzes and key terms, with a separate chat for each subject.

## Features

- Summarize notes into a few short points
- Make flashcards you can click to flip
- Take a short quiz and reveal the answers
- Find key terms with definitions
- Keep a separate saved chat for each subject, and open subjects in their own windows
- Save study sets in the browser
- Offline mode: the four study tools still work without an API key, using simple text rules

## Built with

- HTML, CSS and JavaScript, with no front-end framework
- Node.js and Express
- Claude API, through the official Anthropic SDK

## Run it locally

You need Node.js 20 or newer.

1. Install the packages:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and add your Claude API key from the [Claude Console](https://platform.claude.com). Skip this step to use offline mode. The chat needs a key.

   ```
   ANTHROPIC_API_KEY=your-api-key-here
   ```

3. Start the server:

   ```bash
   npm start
   ```

4. Open `http://localhost:3000`

## How it works

| File | What it does |
|------|--------------|
| `server.js` | Serves the website and passes questions to Claude |
| `public/index.html` | The page |
| `public/app.js` | Study tools, chats and saved sets |
| `public/motion.js` | Scroll animations |
| `public/style.css` | Styles |

The browser sends questions to the server, and the server adds the API key before calling Claude. This way the key never reaches the browser. The `.env` file is in `.gitignore` so it doesn't get committed.

The server has no login or rate limit, so add those before putting it on the public internet with your own key.

The model is set in `server.js`. It uses `claude-opus-5-6`, and changing that line to `claude-haiku-5-5` makes it much cheaper to run.
