// study tools, subject chats and saved study sets
// everything is saved in localStorage, so there is no database or login

const $ = id => document.getElementById(id)

const SAMPLE_NOTES = `Photosynthesis turns light into chemical energy. It happens inside the chloroplast of a plant cell. Chlorophyll is the green pigment that absorbs light. The light reactions split water and release oxygen. The Calvin cycle uses carbon dioxide to build glucose.`

let currentSubject = "General"

// ---------- storage ----------

// returns the fallback if nothing is saved, the data is broken, or storage is blocked
function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (error) {
    console.warn("could not save, storage is full or blocked", error)
  }
}

const getSubjects = () => load("subjects", ["General"])
const getChat = subject => load(`chat_history_${subject}`, [])
const getStudySets = () => load("studySets", [])

function addToChat(subject, role, text) {
  save(`chat_history_${subject}`, [...getChat(subject), { role, text }])
}

// ---------- page helpers ----------

// builds an element with textContent, so notes and ai replies can never run as html
function make(tag, className, text = "") {
  const element = document.createElement(tag)
  element.className = className
  element.textContent = text
  return element
}

// the reason is a smaller second line, used when something went wrong
function showStatus(message, reason = "") {
  $("status").textContent = message
  $("reason").textContent = reason
}

// ---------- ai ----------

// system tells the ai how to act, messages is the conversation so far
async function askAI(system, messages) {
  const response = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ system, messages })
  })

  // an empty object covers replies that are not json, like a 404 page
  const { reply, error } = await response.json().catch(() => ({}))
  if (!reply) throw new Error(error || "The study assistant server isn't responding.")
  return reply
}

// ---------- offline mode ----------
// simple text rules that run when the ai can't be reached

// a new sentence starts after . ? ! or on a new line
function getSentences(notes) {
  return notes.split(/(?<=[.?!])\s+|\n+/).map(s => s.trim()).filter(Boolean)
}

// matches the whole word only, so "cell" does not match "cellular"
// \p{L} means any letter, which keeps accented words working
const wholeWord = word => new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, "iu")

// picks the longest word in each sentence, since long words are usually the topic
// one term per sentence keeps the cards from repeating the same line
function getTerms(notes, limit) {
  const skip = new Set(["because", "between", "different", "important", "through", "without"])
  const terms = []

  for (const sentence of getSentences(notes)) {
    const words = sentence.match(/\p{L}{4,}/gu) || []
    const [longest] = words
      .filter(word => !skip.has(word.toLowerCase()))
      .sort((a, b) => b.length - a.length)

    if (!longest) continue
    skip.add(longest.toLowerCase()) // don't use the same term twice
    terms.push({ term: longest[0].toUpperCase() + longest.slice(1), sentence })
  }

  return terms.slice(0, limit)
}

// ---------- study tools ----------
// each tool has a prompt for the ai and an offline version
// both give back the same text format, so one function can display either

const tools = {
  summary: {
    title: "Summary",
    prompt: "Summarize these notes in 3 to 5 short points, one per line.",
    offline: notes => getSentences(notes).slice(0, 3).join("\n")
  },
  flashcards: {
    title: "Flashcards",
    prompt: "Create 6 flashcards from these notes. Write each one as two lines:\nQ: question\nA: answer",
    offline: notes => getTerms(notes, 6)
      .map(({ term, sentence }) => `Q: ${term}\nA: ${sentence}`).join("\n")
  },
  quiz: {
    title: "Quiz",
    prompt: "Create 5 short-answer quiz questions from these notes. Write each one as two lines:\nQ: question\nA: answer",
    offline: notes => getTerms(notes, 5)
      .map(({ term, sentence }) => `Q: ${sentence.replace(wholeWord(term), "_____")}\nA: ${term}`).join("\n")
  },
  terms: {
    title: "Key terms",
    prompt: "Find up to 10 key terms in these notes. Write one per line as:\nterm: short definition",
    offline: notes => getTerms(notes, 10)
      .map(({ term, sentence }) => `${term}: ${sentence}`).join("\n")
  }
}

async function runTool(name) {
  const { title, prompt, offline } = tools[name]
  const notes = $("notes").value.trim()

  if (!notes) {
    showStatus("Add some notes first, or try the sample notes.")
    $("notes").focus()
    return
  }

  // remember the subject now, in case it gets switched while the ai is working
  const subject = currentSubject
  setBusy(true)
  showStatus(`Making your ${title.toLowerCase()}...`)

  try {
    const reply = await askAI(
      "You are a study assistant. Reply in plain text with no markdown and no intro.",
      [{ role: "user", content: `${prompt}\n\nSubject: ${subject}\n\nNotes:\n${notes}` }]
    )
    showResult(name, reply)
    showStatus(title)
    // saved in the chat too, so you can ask questions about the result
    addToChat(subject, "user", `${title} from my notes`)
    addToChat(subject, "assistant", `${title}:\n${reply}`)
    renderChat()
  } catch (error) {
    console.warn(error)
    const result = offline(notes)
    showResult(name, result)
    if (result) {
      showStatus(`${title} (offline mode)`, `Made without AI. ${error.message}`)
    } else {
      showStatus("These notes are too short for that. Add a few full sentences.")
    }
  }

  setBusy(false)

  // on a phone the results are below the notes, so scroll down to them
  if ($("output").getBoundingClientRect().top > innerHeight - 150) $("status").scrollIntoView()
}

// stops double clicks from sending the same request twice
function setBusy(busy) {
  document.querySelectorAll("[data-tool]").forEach(button => { button.disabled = busy })
  $("output").classList.toggle("busy", busy)
}

// finds every "Q: ... A: ..." pair in the text
function parsePairs(text) {
  const pairs = text.matchAll(/Q:\s*(.+)\s*\n\s*A:\s*(.+)/g)
  return [...pairs].map(([, question, answer]) => ({ question, answer }))
}

function showResult(name, text) {
  // the ai sometimes adds bold marks or bullets even when told not to
  const clean = text.replace(/\*\*/g, "").replace(/^\s*[-*•]\s+/gm, "")
  const pairs = parsePairs(clean)
  let items

  if (name === "flashcards" && pairs.length) {
    items = pairs.map(makeFlashcard)
  } else if (name === "quiz" && pairs.length) {
    items = pairs.map(makeQuizQuestion)
  } else {
    items = clean.split("\n").filter(line => line.trim()).map(line => makeLine(line, name === "terms"))
  }

  // --i staggers the deal-in animation in style.css
  items.forEach((item, i) => item.style.setProperty("--i", i))
  $("output").className = `output ${name}`
  $("output").replaceChildren(...items)
}

// a card with two sides, clicking it flips between them
function makeFlashcard({ question, answer }) {
  const card = make("button", "flashcard")
  const front = make("span", "face front", question)
  const back = make("span", "face back", answer)

  const flip = flipped => {
    card.classList.toggle("flipped", flipped)
    // screen readers should only read the side that is showing
    front.ariaHidden = String(flipped)
    back.ariaHidden = String(!flipped)
  }

  flip(false)
  card.type = "button"
  card.addEventListener("click", () => flip(!card.classList.contains("flipped")))
  card.append(front, back)
  return card
}

// <details> gives us show and hide for free, with keyboard support
function makeQuizQuestion({ question, answer }) {
  const item = make("details", "question")
  item.append(make("summary", "", question), make("p", "", answer))
  return item
}

// one line of text, for key terms the part before the colon gets highlighted
function makeLine(line, isTerm) {
  const colon = line.indexOf(":")
  if (!isTerm || colon < 0) return make("p", "line", line)

  const item = make("p", "line")
  item.append(make("mark", "", line.slice(0, colon)), line.slice(colon + 1))
  return item
}

// ---------- subjects ----------

function selectSubject(subject) {
  const subjects = getSubjects()

  if (!subjects.includes(subject)) {
    subjects.push(subject)
    save("subjects", subjects)
  }

  currentSubject = subject
  $("chatTitle").textContent = `${subject} chat`
  $("setName").placeholder = `${subject} study set`

  $("subjects").replaceChildren(...subjects.map(name => {
    const tab = make("button", "tab", name)
    tab.type = "button"
    tab.ariaPressed = String(name === subject)
    tab.addEventListener("click", () => selectSubject(name))
    return tab
  }))

  renderChat()
}

// ---------- chat ----------

function renderChat() {
  const chat = getChat(currentSubject)
  const bubbles = chat.map(({ role, text }) => make("p", `bubble ${role}`, text))

  if (!bubbles.length) {
    bubbles.push(make("p", "empty", `Ask your first ${currentSubject} question. This chat is saved separately from your other subjects.`))
  }

  $("chat").replaceChildren(...bubbles)
  $("chat").scrollTop = $("chat").scrollHeight
}

async function sendChat() {
  const text = $("chatInput").value.trim()
  if (!text) return

  const subject = currentSubject
  addToChat(subject, "user", text)
  $("chatInput").value = ""
  $("sendChat").disabled = true
  renderChat()

  const waiting = make("p", "bubble assistant waiting", "Thinking...")
  $("chat").append(waiting)
  $("chat").scrollTop = $("chat").scrollHeight

  try {
    // only the last 10 messages are sent, so long chats stay under the free ai limit
    const recent = getChat(subject).slice(-10).map(({ role, text }) => ({ role, content: text }))

    const reply = await askAI(
      `You are a study assistant for ${subject}. Explain things clearly and briefly, in plain text with no markdown.`,
      recent
    )
    addToChat(subject, "assistant", reply)
    renderChat()
  } catch (error) {
    console.warn(error)
    // shown but not saved, so the ai never sees its own error messages later
    waiting.className = "bubble assistant failed"
    waiting.textContent = `No answer this time. ${error.message}`
  }

  $("sendChat").disabled = false
}

// ---------- saved study sets ----------

function saveStudySet() {
  const notes = $("notes").value.trim()

  if (!notes) {
    showStatus("There is nothing to save yet. Add some notes first.")
    return
  }

  const name = $("setName").value.trim() || $("setName").placeholder
  save("studySets", [...getStudySets(), { id: Date.now(), name, notes, subject: currentSubject }])
  $("setName").value = ""
  renderStudySets()
  showStatus(`Saved "${name}"`)
}

function renderStudySets() {
  // newest first
  const cards = getStudySets().reverse().map(set => {
    const card = make("li", "saved-card")
    const openButton = make("button", "button", "Open")
    const deleteButton = make("button", "text-button", "Delete")

    openButton.addEventListener("click", () => {
      $("notes").value = set.notes
      selectSubject(set.subject || "General")
      showStatus(`Opened "${set.name}"`)
      $("workspace").scrollIntoView()
    })

    deleteButton.addEventListener("click", () => {
      save("studySets", getStudySets().filter(other => other.id !== set.id))
      renderStudySets()
    })

    const actions = make("div", "actions")
    actions.append(openButton, deleteButton)
    card.append(
      make("h3", "", set.name),
      make("p", "subject", set.subject || "General"),
      make("p", "preview", set.notes),
      actions
    )
    return card
  })

  $("savedList").replaceChildren(...cards)
  $("savedEmpty").hidden = cards.length > 0
}

// ---------- start the page ----------

document.querySelectorAll("[data-tool]").forEach(button => {
  button.addEventListener("click", () => runTool(button.dataset.tool))
})

$("sample").addEventListener("click", () => {
  $("notes").value = SAMPLE_NOTES
  showStatus("Sample notes added. Pick a tool to try it.")
})

// forms let the enter key work without extra code
// preventDefault stops the browser from reloading the page
function onSubmit(id, action) {
  $(id).addEventListener("submit", event => {
    event.preventDefault()
    action()
  })
}

onSubmit("saveForm", saveStudySet)
onSubmit("chatForm", sendChat)
onSubmit("subjectForm", () => {
  const name = $("newSubject").value.trim()
  if (name) selectSubject(name)
  $("newSubject").value = ""
})

$("openWindow").addEventListener("click", () => {
  window.open(`?subject=${encodeURIComponent(currentSubject)}`, "_blank", "width=900,height=800")
})

// a subject window has the subject in its url, so it skips past the intro
const urlSubject = new URLSearchParams(location.search).get("subject")
selectSubject(getSubjects().includes(urlSubject) ? urlSubject : getSubjects()[0] || "General")
renderStudySets()
if (urlSubject) $("workspace").scrollIntoView({ behavior: "instant" })
