// small express server with two jobs:
// 1. serve the website from the public folder
// 2. pass questions to openai, so the api key never reaches the browser

require("dotenv").config()
const express = require("express")
const path = require("path")

const app = express()
const PORT = process.env.PORT || 3000
const API_KEY = process.env.OPENAI_API_KEY

// only the public folder is shared, so server code and .env stay private
app.use(express.static(path.join(__dirname, "public")))

// the default limit is 100kb, which long notes can go over
app.use(express.json({ limit: "1mb" }))

app.post("/api/openai", async (req, res) => {
  const { messages } = req.body

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "messages must be a list with at least one message" })
  }

  if (!API_KEY) {
    return res.status(503).json({ error: "no api key found, add OPENAI_API_KEY to your .env file" })
  }

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${API_KEY}`
      },
      // the model is set here, not in the browser, so visitors can't pick an expensive one
      body: JSON.stringify({
        model: "gpt-6-luna",
        reasoning_effort: "none", // study answers are simple, so skip the extra thinking time
        max_completion_tokens: 1200,
        messages
      })
    })

    const data = await response.json()

    if (!response.ok) {
      return res.status(response.status).json({ error: data.error?.message || "openai request failed" })
    }

    // send back only the text, the browser doesn't need the rest
    res.json({ reply: data.choices[0].message.content })
  } catch (error) {
    console.error(error)
    res.status(502).json({ error: "could not reach openai" })
  }
})

app.listen(PORT, () => {
  console.log(`study assistant running at http://localhost:${PORT}`)
  if (!API_KEY) console.log("no OPENAI_API_KEY in .env, so the study tools will run in offline mode")
})
