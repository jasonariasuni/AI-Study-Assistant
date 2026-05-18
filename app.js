// grab html elements

const notesEl = document.getElementById("notes")
const outputEl = document.getElementById("output")
const savedListEl = document.getElementById("savedList")

const subjectSelectEl = document.getElementById("subjectSelect")
const newSubjectEl = document.getElementById("newSubject")
const addSubjectBtn = document.getElementById("addSubjectBtn")
const openWindowBtn = document.getElementById("openWindowBtn")

const chatHistoryEl = document.getElementById("chatHistory")
const chatInputEl = document.getElementById("chatInput")
const sendChatBtn = document.getElementById("sendChatBtn")

const summarizeBtn = document.getElementById("summarizeBtn")
const flashcardsBtn = document.getElementById("flashcardsBtn")
const quizBtn = document.getElementById("quizBtn")
const termsBtn = document.getElementById("termsBtn")
const saveBtn = document.getElementById("saveBtn")

let currentSubject = "General"

// page setup

document.addEventListener("DOMContentLoaded", () => {
  setupSubjects()
  loadStudySets()
  renderChatHistory()

  summarizeBtn.addEventListener("click", summarizeNotes)
  flashcardsBtn.addEventListener("click", createFlashcards)
  quizBtn.addEventListener("click", generateQuiz)
  termsBtn.addEventListener("click", findKeyTerms)
  saveBtn.addEventListener("click", saveStudySet)

  addSubjectBtn.addEventListener("click", addSubject)
  openWindowBtn.addEventListener("click", openSubjectWindow)

  subjectSelectEl.addEventListener("change", () => {
    currentSubject = subjectSelectEl.value
    renderChatHistory()
  })

  sendChatBtn.addEventListener("click", sendChatMessage)

  chatInputEl.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      sendChatMessage()
    }
  })
})

// subject helpers

function getSubjects() {
  const subjects = JSON.parse(localStorage.getItem("subjects")) || []

  if (!subjects.includes("General")) {
    subjects.unshift("General")
    saveSubjects(subjects)
  }

  return subjects
}

function saveSubjects(subjects) {
  localStorage.setItem("subjects", JSON.stringify(subjects))
}

function setupSubjects() {
  const subjects = getSubjects()
  const urlSubject = new URLSearchParams(window.location.search).get("subject")

  subjectSelectEl.innerHTML = ""

  subjects.forEach(subject => {
    const option = document.createElement("option")
    option.value = subject
    option.textContent = subject
    subjectSelectEl.appendChild(option)
  })

  if (urlSubject && subjects.includes(urlSubject)) {
    currentSubject = urlSubject
  } else {
    currentSubject = subjects[0] || "General"
  }

  subjectSelectEl.value = currentSubject
}

function addSubject() {
  const subjectName = newSubjectEl.value.trim()

  if (!subjectName) {
    showMessage("Enter a subject name first.")
    return
  }

  const subjects = getSubjects()

  if (!subjects.includes(subjectName)) {
    subjects.push(subjectName)
    saveSubjects(subjects)
  }

  currentSubject = subjectName
  newSubjectEl.value = ""
  setupSubjects()
  renderChatHistory()
  showMessage(`Subject added: ${subjectName}`)
}

function openSubjectWindow() {
  if (!currentSubject) {
    showMessage("Choose a subject first.")
    return
  }

  const url = `${window.location.pathname}?subject=${encodeURIComponent(currentSubject)}`
  window.open(url, "_blank", "width=900,height=800")
}

// chat helpers

function getChatKey(subject) {
  return `chat_history_${subject}`
}

function getChatHistory(subject) {
  return JSON.parse(localStorage.getItem(getChatKey(subject))) || []
}

function saveChatHistory(subject, history) {
  localStorage.setItem(getChatKey(subject), JSON.stringify(history))
}

function renderChatHistory() {
  const history = getChatHistory(currentSubject)

  if (history.length === 0) {
    chatHistoryEl.innerHTML = `
      <div class="chat-message assistant">
        <strong>AI:</strong>
        <p>No messages yet for ${escapeHtml(currentSubject)}.</p>
      </div>
    `
    return
  }

  chatHistoryEl.innerHTML = history.map(message => {
    const label = message.role === "user" ? "You" : "AI"

    return `
      <div class="chat-message ${message.role}">
        <strong>${label}:</strong>
        <p>${escapeHtml(message.text)}</p>
      </div>
    `
  }).join("")

  chatHistoryEl.scrollTop = chatHistoryEl.scrollHeight
}

async function sendChatMessage() {
  const userMessage = chatInputEl.value.trim()

  if (!userMessage) {
    return
  }

  const history = getChatHistory(currentSubject)

  history.push({
    role: "user",
    text: userMessage
  })

  saveChatHistory(currentSubject, history)
  chatInputEl.value = ""
  renderChatHistory()

  try {
    const aiResponse = await askProxy(userMessage, currentSubject, history)

    history.push({
      role: "assistant",
      text: aiResponse
    })

    saveChatHistory(currentSubject, history)
    renderChatHistory()
  } catch (error) {
    history.push({
      role: "assistant",
      text: "The AI request failed. Make sure your server is running and your .env file has your API key."
    })

    saveChatHistory(currentSubject, history)
    renderChatHistory()
  }
}

async function askProxy(message, subject, history) {
  const messages = [
    {
      role: "system",
      content: `You are an AI study assistant for ${subject}. Help the student understand the topic clearly.`
    },
    ...history.map(item => ({
      role: item.role,
      content: item.text
    })),
    {
      role: "user",
      content: message
    }
  ]

  const response = await fetch("/api/openai", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      messages
    })
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error("proxy request failed")
  }

  return data.choices[0].message.content
}

// ai study tools

async function summarizeNotes() {
  const notes = notesEl.value.trim()

  if (!notes) {
    showMessage("Please enter notes first.")
    return
  }

  showMessage("Generating summary...")

  const prompt = `
Summarize these notes into 3 to 5 clear bullet points.

Subject: ${currentSubject}

Notes:
${notes}
`

  try {
    const response = await callProxyPrompt(prompt)
    renderOutput("Summary", formatText(response))
    saveAssistantToolMessage("Summary", response)
  } catch (error) {
    const localSummary = mockSummarize(notes)
    renderOutput("Summary", localSummary.map(item => `<p>${escapeHtml(item)}</p>`).join(""))
  }
}

async function createFlashcards() {
  const notes = notesEl.value.trim()

  if (!notes) {
    showMessage("Please enter notes first.")
    return
  }

  showMessage("Creating flashcards...")

  const prompt = `
Create 6 flashcards from these notes.
Use this format:

Q: question
A: answer

Subject: ${currentSubject}

Notes:
${notes}
`

  try {
    const response = await callProxyPrompt(prompt)
    renderOutput("Flashcards", formatText(response))
    saveAssistantToolMessage("Flashcards", response)
  } catch (error) {
    const cards = mockFlashcards(notes)

    const html = cards.map(card => {
      return `
        <div class="small-card">
          <strong>Q:</strong> ${escapeHtml(card.q)}
          <br>
          <strong>A:</strong> ${escapeHtml(card.a)}
        </div>
      `
    }).join("")

    renderOutput("Flashcards", html)
  }
}

async function generateQuiz() {
  const notes = notesEl.value.trim()

  if (!notes) {
    showMessage("Please enter notes first.")
    return
  }

  showMessage("Generating quiz...")

  const prompt = `
Create a 5 question quiz from these notes.
Include the answer under each question.
Use short-answer questions.

Subject: ${currentSubject}

Notes:
${notes}
`

  try {
    const response = await callProxyPrompt(prompt)
    renderOutput("Quiz", formatText(response))
    saveAssistantToolMessage("Quiz", response)
  } catch (error) {
    const quiz = mockQuiz(notes)

    const html = quiz.map((question, index) => {
      return `
        <div class="small-card">
          <strong>Q${index + 1}:</strong> ${escapeHtml(question.q)}
          <br>
          <strong>Answer:</strong> ${escapeHtml(question.a)}
        </div>
      `
    }).join("")

    renderOutput("Quiz", html)
  }
}

async function findKeyTerms() {
  const notes = notesEl.value.trim()

  if (!notes) {
    showMessage("Please enter notes first.")
    return
  }

  showMessage("Finding key terms...")

  const prompt = `
Find the 10 most important key terms from these notes.
For each term, give a short definition.

Subject: ${currentSubject}

Notes:
${notes}
`

  try {
    const response = await callProxyPrompt(prompt)
    renderOutput("Key Terms", formatText(response))
    saveAssistantToolMessage("Key Terms", response)
  } catch (error) {
    const terms = mockKeyTerms(notes)
    renderOutput("Key Terms", `<p>${terms.map(term => escapeHtml(term)).join(", ")}</p>`)
  }
}

async function callProxyPrompt(prompt) {
  const response = await fetch("/api/openai", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      prompt
    })
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error("proxy request failed")
  }

  return data.choices[0].message.content
}

function saveAssistantToolMessage(title, response) {
  const history = getChatHistory(currentSubject)

  history.push({
    role: "assistant",
    text: `${title}:\n${response}`
  })

  saveChatHistory(currentSubject, history)
  renderChatHistory()
}

// saved study sets

function saveStudySet() {
  const notes = notesEl.value.trim()

  if (!notes) {
    showMessage("Nothing to save. Paste notes first.")
    return
  }

  const name = prompt("Name this study set:", `${currentSubject} Study Set`)

  if (!name) {
    return
  }

  const sets = JSON.parse(localStorage.getItem("studySets")) || []

  sets.push({
    id: Date.now(),
    name,
    notes,
    subject: currentSubject
  })

  localStorage.setItem("studySets", JSON.stringify(sets))
  loadStudySets()
  showMessage(`Saved "${name}"`)
}

function loadStudySets() {
  const sets = JSON.parse(localStorage.getItem("studySets")) || []

  savedListEl.innerHTML = ""

  if (sets.length === 0) {
    savedListEl.innerHTML = `<li>No saved study sets yet.</li>`
    return
  }

  sets.slice().reverse().forEach(set => {
    const li = document.createElement("li")

    const leftSide = document.createElement("div")
    leftSide.innerHTML = `
      <strong>${escapeHtml(set.name)}</strong>
      <span>${escapeHtml(set.subject || "General")}</span>
    `

    const buttons = document.createElement("div")
    buttons.className = "saved-buttons"

    const loadBtn = document.createElement("button")
    loadBtn.textContent = "Load"
    loadBtn.addEventListener("click", () => {
      notesEl.value = set.notes
      currentSubject = set.subject || "General"
      setupSubjects()
      renderChatHistory()
      showMessage(`Loaded "${set.name}"`)
    })

    const deleteBtn = document.createElement("button")
    deleteBtn.textContent = "Delete"
    deleteBtn.addEventListener("click", () => {
      deleteStudySet(set.id)
    })

    buttons.appendChild(loadBtn)
    buttons.appendChild(deleteBtn)

    li.appendChild(leftSide)
    li.appendChild(buttons)

    savedListEl.appendChild(li)
  })
}

function deleteStudySet(id) {
  const sets = JSON.parse(localStorage.getItem("studySets")) || []
  const updatedSets = sets.filter(set => set.id !== id)

  localStorage.setItem("studySets", JSON.stringify(updatedSets))
  loadStudySets()
}

// local fallback tools

function mockSummarize(text) {
  const sentences = text.replace(/\n/g, " ").split(/(?<=[.?!])\s+/).filter(Boolean)

  if (sentences.length === 0) {
    return ["No summary could be made."]
  }

  return sentences.slice(0, 3)
}

function mockFlashcards(text) {
  const sentences = text.replace(/\n/g, " ").split(/(?<=[.?!])\s+/).filter(Boolean)

  return sentences.slice(0, 6).map(sentence => {
    const words = sentence.split(" ").filter(Boolean)
    const preview = words.slice(0, 5).join(" ")

    return {
      q: `Explain: ${preview}`,
      a: sentence
    }
  })
}

function mockQuiz(text) {
  const sentences = text.replace(/\n/g, " ").split(/(?<=[.?!])\s+/).filter(Boolean)

  return sentences.slice(0, 5).map(sentence => {
    const words = sentence.split(" ").filter(Boolean)
    const preview = words.slice(0, 6).join(" ")

    return {
      q: `What does this mean: ${preview}?`,
      a: sentence
    }
  })
}

function mockKeyTerms(text) {
  const stopWords = new Set([
    "the",
    "and",
    "that",
    "with",
    "from",
    "this",
    "these",
    "those",
    "for",
    "are",
    "was",
    "were",
    "have",
    "has",
    "had",
    "but",
    "not",
    "you",
    "your",
    "into",
    "about",
    "because"
  ])

  const words = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)

  const frequency = {}

  words.forEach(word => {
    if (word.length > 5 && !stopWords.has(word)) {
      frequency[word] = (frequency[word] || 0) + 1
    }
  })

  return Object.entries(frequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(entry => entry[0])
}

// display helpers

function showMessage(message) {
  outputEl.innerHTML = `
    <div class="card message">
      ${escapeHtml(message)}
    </div>
  `
}

function renderOutput(title, html) {
  outputEl.innerHTML = `
    <h3>${escapeHtml(title)}</h3>
    <div class="result">
      ${html}
    </div>
  `
}

function formatText(text) {
  return escapeHtml(text).replace(/\n/g, "<br>")
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, character => {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    }[character]
  })
}