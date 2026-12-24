// scroll animations
// this file only turns the scroll position into css variables from 0 to 1
// style.css decides what actually moves

const root = document.documentElement
const hero = document.querySelector(".hero")
const demo = document.querySelector(".demo")
const steps = [...document.querySelectorAll(".steps li")]
const rising = [...document.querySelectorAll(".rise")]
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)")

// how far value is between start and end, kept inside 0 and 1
const progress = (value, start, end) => Math.min(1, Math.max(0, (value - start) / (end - start)))

let waiting = false

function update() {
  waiting = false
  if (reducedMotion.matches) return

  const screen = innerHeight

  // hero cards spread apart as the hero scrolls away
  hero.style.setProperty("--away", progress(scrollY, 0, hero.offsetHeight))

  // the demo is several screens tall and its content sticks in place,
  // so scrolling through it plays the steps one after another
  const box = demo.getBoundingClientRect()
  const travel = box.height - screen
  const played = travel > 0 ? progress(-box.top, 0, travel) : 1 // short screens skip to the end
  demo.style.setProperty("--mark", progress(played, 0.12, 0.34))
  demo.style.setProperty("--deal", progress(played, 0.4, 0.62))
  demo.style.setProperty("--flip", progress(played, 0.74, 0.9))

  const active = played < 0.12 ? 0 : played < 0.38 ? 1 : played < 0.7 ? 2 : 3
  steps.forEach((step, i) => step.classList.toggle("active", i === active))

  // everything else slides up while it enters the screen
  // offsetTop is used because it ignores the css transform we are changing
  const pageEnd = root.scrollHeight - screen
  for (const element of rising) {
    const start = Math.min(element.offsetTop - screen, pageEnd - screen * 0.3)
    element.style.setProperty("--in", progress(scrollY, start, start + screen * 0.3))
  }
}

// scroll fires many times per frame, so only update once per frame
function requestUpdate() {
  if (waiting) return
  waiting = true
  requestAnimationFrame(update)
}

function setMotion() {
  root.classList.toggle("motion", !reducedMotion.matches)
  update()
}

addEventListener("scroll", requestUpdate, { passive: true })
new ResizeObserver(requestUpdate).observe(document.body)
reducedMotion.addEventListener("change", setMotion)
setMotion()
