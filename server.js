// openai proxy server
// keeps the api key hidden from the browser

const express = require("express")
const cors = require("cors")
const path = require("path")
require("dotenv").config()

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json())
app.use(express.static(path.join(__dirname)))

if (!process.env.OPENAI_API_KEY) {
  console.log("missing openai api key in .env")
}

app.post("/api/openai", async (req, res) => {
  try {
    const {
      prompt,
      messages,
      model = "gpt-4o-mini",
      temperature = 0.2,
      max_tokens = 900
    } = req.body

    const finalMessages = messages || [
      {
        role: "system",
        content: "You are a helpful AI study assistant. Keep answers clear and useful for students."
      },
      {
        role: "user",
        content: prompt
      }
    ]

    const openAIResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model,
        messages: finalMessages,
        temperature,
        max_tokens
      })
    })

    const data = await openAIResponse.json()

    if (!openAIResponse.ok) {
      return res.status(openAIResponse.status).json(data)
    }

    res.json(data)
  } catch (error) {
    res.status(500).json({
      error: error.message
    })
  }
})

app.listen(PORT, () => {
  console.log(`server running on http://localhost:${PORT}`)
  console.log(`frontend running on http://localhost:${PORT}`)
  console.log(`proxy endpoint: http://localhost:${PORT}/api/openai`)
})