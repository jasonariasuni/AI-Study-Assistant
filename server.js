// small express server with two jobs:
// 1. serve the website from the public folder
// 2. pass questions to groq, which runs the ai model, so the api key never reaches the browser

require("dotenv").config()
const express = require("express")
const Groq = require("groq-sdk")
const path = require("path")

const app = express()
const PORT = process.env.PORT || 3000

// without a key the site still works, just in offline mode
// retries are off because every try counts toward the free limit
const groq = process.env.GROQ_API_KEY ? new Groq({ maxRetries: 0 }) : null

// only the public folder is shared, so server code and .env stay private
app.use(express.static(path.join(__dirname, "public")))

// the default limit is 100kb, which long notes can go over
app.use(express.json({ limit: "1mb" }))

app.post("/api/ask", async (req, res) => {
  const { system, messages } = req.body

  if (typeof system !== "string" || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "The request needs instructions and at least one message." })
  }

  if (!groq) {
    return res.status(503).json({ error: "The server has no Groq API key. Add GROQ_API_KEY to the .env file and restart it." })
  }

  try {
    const response = await groq.chat.completions.create({
      // the model is set here, not in the browser, so visitors can't change it
      model: "openai/gpt-oss-120b",
      reasoning_effort: "low", // study answers are simple, so spend fewer tokens thinking
      max_completion_tokens: 2000, // the free plan only allows 8,000 tokens a minute
      messages: [{ role: "system", content: system }, ...messages]
    })

    const reply = response.choices[0].message.content
    if (!reply) return res.status(502).json({ error: "The AI sent back an empty answer. Try again." })

    res.json({ reply })
  } catch (error) {
    console.error(error)
    res.status(error.status || 502).json({ error: explainError(error) })
  }
})

// turns groq's error codes into messages a student can act on
function explainError(error) {
  if (error.status === 401) {
    return "The Groq API key was rejected. Check GROQ_API_KEY in the .env file."
  }

  if (error.status === 413) {
    return "That's too much text for the free AI plan. Try a shorter section."
  }

  if (error.status === 429) {
    // groq says how many seconds to wait, if it doesn't then assume a minute
    const seconds = Number(error.headers?.get("retry-after")) || 60
    const minutes = Math.ceil(seconds / 60)
    return `The free AI limit is used up for now. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`
  }

  return "The AI couldn't answer. The server log has the details."
}

app.listen(PORT, () => {
  console.log(`study assistant running at http://localhost:${PORT}`)
  if (!groq) console.log("no GROQ_API_KEY in .env, so the study tools will run in offline mode")
})
