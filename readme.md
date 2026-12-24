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
- Groq API, which runs the open gpt-oss-120b model and has a free plan

## Run it locally

You need Node.js 20 or newer.

1. Install the packages:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and add a free API key from the [Groq Console](https://console.groq.com/keys). Skip this step to use offline mode. The chat needs a key.

   ```
   GROQ_API_KEY=your-api-key-here
   ```

3. Start the server:

   ```bash
   npm start
   ```

4. Open `http://localhost:3000`

## How it works

| File | What it does |
|------|--------------|
| `server.js` | Serves the website and passes questions to Groq |
| `public/index.html` | The page |
| `public/app.js` | Study tools, chats and saved sets |
| `public/motion.js` | Scroll animations |
| `public/style.css` | Styles |

The browser sends questions to the server, and the server adds the API key before calling Groq. This way the key never reaches the browser. The `.env` file is in `.gitignore` so it doesn't get committed.

The server has no login or rate limit, so add those before putting it on the public internet with your own key.

Groq's free plan allows about 100 requests a day and 8,000 tokens a minute, shared by everyone using the same key. If a limit is hit, the app says so and the study tools switch to offline mode. See [Groq's rate limits](https://console.groq.com/docs/rate-limits) for current numbers.
