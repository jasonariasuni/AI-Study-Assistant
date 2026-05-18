# AI-Powered Study Assistant

A basic web app that helps students study by summarizing notes, creating flashcards, generating quiz questions, and finding key terms.

## Features

- Paste study notes
- Generate summaries
- Create flashcards
- Make quiz questions
- Find important terms

## Technologies Used

- HTML
- CSS
- JavaScript
- AI API planned

## Future Improvements

- Connect to OpenAI or Gemini API
- Save notes to local storage
- Add login system
- Add different study modes
- Export flashcards

## Run locally

1. Open [index.html](index.html) in your browser.
2. Paste or type notes into the input area.
3. Use the buttons to generate a summary, flashcards, quiz, or key terms.
4. Save study sets locally with the "Save Study Set" button.

This version supports calling the OpenAI API directly from the browser (client-side) for quick testing.

Using OpenAI from the browser

- Enter your OpenAI API key in the input near the top of the page and check "Enable OpenAI".
- When enabled, the app will call the OpenAI Chat Completions endpoint (`gpt-3.5-turbo`) to generate summaries, flashcards, quizzes, and key terms.

Security note

- Calling OpenAI directly from the browser exposes your API key to users and is NOT recommended for production.
- For production, implement a small server-side proxy that stores the API key securely and forwards requests from the frontend.

If OpenAI is not enabled, the app falls back to the local mock helpers in `app.js`.

## Multi-subject chat windows

Each subject has its own chat history stored in localStorage. You can:

- Create new subjects using the "Add Subject" button
- Switch between subjects using the dropdown
- Open a subject in a new window using "Open Subject in New Window"
- Each window maintains its own independent chat history

## Using the proxy server (recommended for production)

### Setup

1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file in the project root and add your OpenAI API key:

```
OPENAI_API_KEY=sk-your-key-here
```

**Security:** Never commit the `.env` file to GitHub. Add it to `.gitignore`.

3. Start the proxy server:

```bash
node server.js
```

4. Open your browser and go to `http://localhost:3000`

5. In the app, enter `http://localhost:3000/api/openai` as the proxy URL and check "Use Proxy"

### Why use the proxy?

- Your OpenAI API key stays on your server and never reaches the browser
- The frontend just sends prompts and receives responses
- Much safer for production use
