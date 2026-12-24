// small express server with two jobs:
// 1. serve the website from the public folder
// 2. pass questions to claude, so the api key never reaches the browser

require("dotenv").config()
const Anthropic = require("@anthropic-ai/sdk")
const express = require("express")
const path = require("path")

const app = express()
const PORT = process.env.PORT || 3000

// without a key the site still works, just in offline mode
const claude = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null

// only the public folder is shared, so server code and .env stay private
app.use(express.static(path.join(__dirname, "public")))

// the default limit is 100kb, which long notes can go over
app.use(express.json({ limit: "1mb" }))

app.post("/api/ask", async (req, res) => {
  const { system, messages } = req.body

  if (typeof system !== "string" || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "The request needs instructions and at least one message." })
  }

  if (!claude) {
    return res.status(503).json({ error: "The server has no Claude API key. Add ANTHROPIC_API_KEY to the .env file and restart it." })
  }

  try {
    // the model is set here, not in the browser, so visitors can't pick an expensive one
    const response = await claude.beta.messages.create({
      model: "claude-opus-5-6",
      max_tokens: 16000,
      output_config: { effort: "low" }, // study answers are simple, so keep them quick and cheap
      // if a safety filter declines a question, let another claude model try it
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages
    })

    if (response.stop_reason === "refusal") {
      return res.status(422).json({ error: "Claude declined to answer that one. Try asking it another way." })
    }

    // a response is a list of blocks, and only the text ones are the answer
    const reply = response.content
      .filter(block => block.type === "text")
      .map(block => block.text)
      .join("")

    res.json({ reply })
  } catch (error) {
    console.error(error)

    if (error instanceof Anthropic.AuthenticationError) {
      res.status(502).json({ error: "The Claude API key was rejected. Check ANTHROPIC_API_KEY in the .env file." })
    } else if (error instanceof Anthropic.RateLimitError) {
      res.status(429).json({ error: "Too many requests right now. Wait a minute and try again." })
    } else {
      res.status(502).json({ error: "Claude couldn't answer. The server log has the details." })
    }
  }
})

app.listen(PORT, () => {
  console.log(`study assistant running at http://localhost:${PORT}`)
  if (!claude) console.log("no ANTHROPIC_API_KEY in .env, so the study tools will run in offline mode")
})
