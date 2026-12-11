type Sentence = { speaker: string; english: string };
type Lesson = { source: string; sentences: Sentence[] };
type SpokenWord = { element: HTMLSpanElement; end: number };
type ActiveWord = { element: HTMLSpanElement; duration: number };
type LessonRow = { element: HTMLLIElement; words: SpokenWord[] };
type PlaybackMode = "single" | "continuous";
type Theme = "light" | "dark";
type Preferences = { theme: Theme; voiceURI: string };

const themeToggle = document.querySelector<HTMLButtonElement>("#theme-toggle")!;
const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!;
const editor = document.querySelector<HTMLDetailsElement>("#editor")!;
const editorForm = document.querySelector<HTMLFormElement>("#editor-form")!;
const source = document.querySelector<HTMLTextAreaElement>("#source")!;
const count = document.querySelector("#character-count")!;
const clearSource = document.querySelector<HTMLButtonElement>("#clear-source")!;
const showSpeakers = document.querySelector<HTMLInputElement>("#show-speakers")!;
const loadSample = document.querySelector<HTMLButtonElement>("#load-sample")!;
const editorFeedback = document.querySelector<HTMLParagraphElement>("#editor-feedback")!;
const transcript = document.querySelector<HTMLDivElement>("#transcript")!;
const transcriptContent = document.querySelector<HTMLDivElement>("#transcript-content")!;
const sentenceList = document.querySelector<HTMLOListElement>("#sentences")!;
const readingUnderline = document.querySelector<HTMLSpanElement>("#reading-underline")!;
const lessonSize = document.querySelector("#lesson-size")!;
const voiceSelect = document.querySelector<HTMLSelectElement>("#voice")!;
const voiceSource = document.querySelector("#voice-source")!;
const position = document.querySelector("#position")!;
const progress = document.querySelector<HTMLProgressElement>("#progress")!;
const previous = document.querySelector<HTMLButtonElement>("#previous")!;
const next = document.querySelector<HTMLButtonElement>("#next")!;
const play = document.querySelector<HTMLButtonElement>("#play")!;
const repeat = document.querySelector<HTMLButtonElement>("#repeat")!;
const speed = document.querySelector<HTMLSelectElement>("#speed")!;
const playFeedback = document.querySelector<HTMLParagraphElement>("#play-feedback")!;

const storageKey = "shadow-english.lesson.v1";
const preferenceKey = "shadow-english.preferences";
const mobile = matchMedia("(max-width: 780px)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const numberFormat = new Intl.NumberFormat("en");
const synthesis = window.speechSynthesis;
const segmenter = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter("en", { granularity: "sentence" })
  : null;

const preferences = restorePreferences();
let englishVoices: SpeechSynthesisVoice[] = [];
let lesson = restoreLesson() ?? sampleLesson();
let activeIndex = 0;
let playbackMode: PlaybackMode | null = null;
let looping = false;
let pendingSpeech: number | undefined;
let pendingHighlight: number | undefined;
let highlightedWord: ActiveWord | undefined;
let underlineMotion: Animation | undefined;
let utterance: SpeechSynthesisUtterance | null = null;
let rows: LessonRow[] = [];

function sampleLesson(): Lesson {
  const text = [
    "I used to think I needed a whole hour to practise English. Now I spend ten minutes reading aloud before breakfast.",
    "I start with a short passage and listen to it once. Then I repeat each sentence until it feels natural.",
    "Some days I stumble over the same words. Those are the words I pay attention to the next morning.",
  ].join("\n\n");
  return { source: text, sentences: parseText(text, false) };
}

function restoreLesson(): Lesson | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (
      typeof saved?.source === "string" && saved.source.trim() &&
      Array.isArray(saved.sentences) && saved.sentences.length &&
      saved.sentences.every((entry: Sentence | null) =>
        typeof entry?.speaker === "string" &&
        typeof entry.english === "string" && entry.english.trim())
    ) {
      return {
        source: saved.source,
        sentences: saved.sentences.map(({ speaker, english }: Sentence) => ({ speaker, english })),
      };
    }
  } catch {
    // Storage can be disabled or cleared independently of the app.
  }
  return null;
}

function saveLesson() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(lesson));
  } catch {
    setFeedback(playFeedback, "Browser storage is unavailable. This lesson is available for this session only.");
  }
}

function restorePreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) ?? "null");
    return {
      theme: saved?.theme === "light" ? "light" : "dark",
      voiceURI: typeof saved?.voiceURI === "string" ? saved.voiceURI : "",
    };
  } catch {
    return { theme: "dark", voiceURI: "" };
  }
}

function savePreferences() {
  try {
    localStorage.setItem(preferenceKey, JSON.stringify(preferences));
  } catch {
    // The preferences remain usable in the current tab.
  }
}

function applyTheme() {
  const root = document.documentElement;
  root.dataset.theme = preferences.theme;
  themeToggle.textContent = preferences.theme === "light" ? "Dark mode" : "Light mode";
  themeColor.content = getComputedStyle(root).getPropertyValue("--background").trim();
}

function resolveVoice() {
  return englishVoices.find(({ voiceURI }) => voiceURI === preferences.voiceURI && preferences.voiceURI !== "")
    ?? englishVoices.find(({ localService, lang }) => localService && /^en[-_]US$/i.test(lang))
    ?? englishVoices.find(({ localService }) => localService)
    ?? englishVoices[0];
}

function updateVoiceSource() {
  const voice = resolveVoice();
  voiceSource.textContent = voice ? (voice.localService ? "Offline" : "Online") : "System default";
}

function refreshVoices() {
  englishVoices = synthesis?.getVoices().filter(({ lang }) => /^en(?:[-_]|$)/i.test(lang)) ?? [];
  const local = document.createElement("optgroup");
  local.label = "Offline";
  const online = document.createElement("optgroup");
  online.label = "Online";
  for (const voice of englishVoices) {
    const group = voice.localService ? local : online;
    group.append(new Option(voice.name + " (" + voice.lang + ")", voice.voiceURI));
  }
  voiceSelect.replaceChildren(new Option("Automatic", ""), ...[local, online].filter((group) => group.childElementCount));
  voiceSelect.value = englishVoices.some(({ voiceURI }) => voiceURI === preferences.voiceURI) ? preferences.voiceURI : "";
  voiceSelect.disabled = englishVoices.length === 0;
  updateVoiceSource();
}

function parseText(text: string, withSpeakers: boolean): Sentence[] {
  const entries: Sentence[] = [];
  let speaker = "";
  for (const rawLine of text.split(/\r\n?|\n/)) {
    let line = rawLine.trim();
    if (!line) continue;

    const label = withSpeakers ? /^([\p{L}\p{N}][\p{L}\p{N} .’'_-]{0,29}):\s*(.*)$/u.exec(line) : null;
    if (label) {
      speaker = label[1].trim();
      line = label[2].trim();
    }
    if (!line) continue;

    const sentences = segmenter
      ? Array.from(segmenter.segment(line), ({ segment }) => segment.trim())
      : line.split(/(?<=[.!?])\s+/);
    for (const english of sentences) {
      if (english) entries.push({ speaker, english });
    }
  }
  return entries;
}

function setFeedback(element: HTMLParagraphElement, text = "", error = false) {
  element.textContent = text;
  element.hidden = !text;
  element.classList.toggle("is-error", error);
}

function updateCount() {
  const length = source.value.length;
  count.textContent = numberFormat.format(length) + (length === 1 ? " character" : " characters");
  clearSource.disabled = !source.value;
}

function renderWords(paragraph: HTMLParagraphElement, text: string): SpokenWord[] {
  const words: SpokenWord[] = [];
  let end = 0;
  for (const match of text.matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['’‐‑-][\p{L}\p{M}\p{N}]+)*/gu)) {
    const start = match.index!;
    const element = document.createElement("span");
    element.textContent = match[0];
    paragraph.append(text.slice(end, start), element);
    end = start + match[0].length;
    words.push({ element, end });
  }
  paragraph.append(text.slice(end));
  return words;
}

function renderLesson() {
  rows = [];
  const fragment = document.createDocumentFragment();
  for (const [index, sentence] of lesson.sentences.entries()) {
    const item = document.createElement("li");
    item.className = "sentence";
    const copy = document.createElement("div");
    copy.className = "sentence-copy";
    copy.lang = "en";
    if (sentence.speaker) {
      const speaker = document.createElement("span");
      speaker.className = "speaker";
      speaker.textContent = sentence.speaker;
      copy.append(speaker);
    }
    const english = document.createElement("p");
    english.className = "english";
    const words = renderWords(english, sentence.english);
    copy.append(english);

    const button = document.createElement("button");
    button.type = "button";
    button.className = "icon-button sentence-play";
    const label = "Play sentence " + numberFormat.format(index + 1);
    button.setAttribute("aria-label", label);
    button.title = label;
    const icon = document.createElement("span");
    icon.className = "play-mark";
    icon.setAttribute("aria-hidden", "true");
    button.append(icon);
    button.addEventListener("click", () => {
      selectSentence(index);
      startSpeech("single");
    });
    item.append(copy, button);
    fragment.append(item);
    rows.push({ element: item, words });
  }

  sentenceList.replaceChildren(fragment);
  const total = lesson.sentences.length;
  lessonSize.textContent = numberFormat.format(total) + (total === 1 ? " sentence" : " sentences");
  transcript.scrollTop = 0;
  rows[activeIndex].element.setAttribute("aria-current", "true");
  updatePlayer();
}

function applyLesson(newLesson: Lesson) {
  stopSpeech();
  setFeedback(playFeedback);
  setFeedback(editorFeedback);
  lesson = newLesson;
  activeIndex = 0;
  source.value = lesson.source;
  showSpeakers.checked = lesson.sentences.some(({ speaker }) => speaker);
  updateCount();
  renderLesson();
  if (mobile.matches) editor.open = false;
  saveLesson();
}

function selectSentence(index: number) {
  if (index !== activeIndex) rows[activeIndex].element.removeAttribute("aria-current");
  activeIndex = index;
  const row = rows[index].element;
  row.setAttribute("aria-current", "true");
  updatePlayer();

  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && selection.containsNode(transcript, true)) return;

  const bounds = row.getBoundingClientRect();
  const viewport = transcript.getBoundingClientRect();
  if (bounds.top < viewport.top || bounds.bottom > viewport.bottom) {
    transcript.scrollTo({
      top: transcript.scrollTop + bounds.top - viewport.top - 8,
      behavior: reducedMotion.matches ? "instant" : "smooth",
    });
  }
}

function updatePlayer() {
  const total = lesson.sentences.length;
  position.textContent = "Sentence " + (activeIndex + 1) + " of " + total;
  progress.max = total;
  progress.value = activeIndex + 1;
  previous.disabled = activeIndex === 0;
  next.disabled = activeIndex === total - 1;
  play.classList.toggle("is-playing", playbackMode !== null);
  const label = playbackMode ? "Stop playback" : "Play from current sentence";
  play.setAttribute("aria-label", label);
  play.title = label;
  repeat.setAttribute("aria-pressed", String(looping));
}

function underlineFrame(x: number, y: number, width: number, opacity = 1) {
  return { transform: "translate(" + x + "px, " + y + "px)", width: width + "px", opacity };
}

function positionUnderline(word?: ActiveWord, elapsed = 0) {
  underlineMotion?.cancel();
  underlineMotion = undefined;
  readingUnderline.style.opacity = "0";
  const target = word?.element.getClientRects()[0];
  if (!word || !target) return;

  const origin = transcriptContent.getBoundingClientRect();
  const x = target.left - origin.left;
  const y = target.bottom - origin.top - 1;
  const filled = underlineFrame(x, y, target.width);
  if (reducedMotion.matches || typeof readingUnderline.animate !== "function") {
    readingUnderline.style.transform = filled.transform;
    readingUnderline.style.width = filled.width;
    readingUnderline.style.opacity = "1";
    return;
  }

  underlineMotion = readingUnderline.animate([
    { ...underlineFrame(x, y, 0), offset: 0, easing: "cubic-bezier(.25, .65, .35, 1)" },
    { ...filled, offset: .58 },
    { ...filled, offset: .68, easing: "ease-in-out" },
    { ...underlineFrame(x + target.width, y, 0, 0), offset: 1 },
  ], { duration: word.duration });
  if (elapsed > 0) underlineMotion.currentTime = elapsed;
}

function showSpokenWord(word?: ActiveWord) {
  if (word?.element === highlightedWord?.element) return;
  highlightedWord?.element.classList.remove("spoken-word");
  highlightedWord = word;
  highlightedWord?.element.classList.add("spoken-word");
  positionUnderline(word);
}

function clearSpokenWord() {
  clearTimeout(pendingHighlight);
  pendingHighlight = undefined;
  showSpokenWord();
}

function followSpokenWords(speech: SpeechSynthesisUtterance, words: SpokenWord[]) {
  let lastBoundary = -1;
  let lastBoundaryAt = 0;
  let cadence = .85;

  function wordDuration(index: number) {
    const length = words[index].element.textContent?.length ?? 0;
    return (190 + Math.min(length, 12) * 32) / speech.rate;
  }

  function estimateWord(index: number) {
    if (utterance !== speech || index >= words.length) return;
    const duration = wordDuration(index);
    showSpokenWord({ element: words[index].element, duration });
    if (index + 1 < words.length) {
      pendingHighlight = window.setTimeout(() => estimateWord(index + 1), duration);
    }
  }

  speech.onstart = () => {
    if (lastBoundary <= 0) estimateWord(0);
  };
  speech.onboundary = ({ name, charIndex }) => {
    if (utterance !== speech || name === "sentence") return;
    const index = words.findIndex(({ end }) => end > charIndex);
    if (index <= lastBoundary) return;
    const now = performance.now();
    const elapsed = now - lastBoundaryAt;
    if (lastBoundary >= 0 && index === lastBoundary + 1 && elapsed > 40) {
      const ratio = Math.max(.4, Math.min(1.5, elapsed / wordDuration(lastBoundary)));
      cadence = cadence * .65 + ratio * .35;
    }
    lastBoundary = index;
    lastBoundaryAt = now;
    // Switch from estimated timing once the engine reports word progress.
    if (index > 0) {
      clearTimeout(pendingHighlight);
      pendingHighlight = undefined;
    }
    showSpokenWord({ element: words[index].element, duration: wordDuration(index) * cadence });
  };
}

function stopSpeech() {
  playbackMode = null;
  clearSpokenWord();
  if (pendingSpeech !== undefined) {
    clearTimeout(pendingSpeech);
    pendingSpeech = undefined;
  }
  if (utterance) {
    utterance = null;
    synthesis?.cancel();
  }
  updatePlayer();
}

function startSpeech(mode: PlaybackMode) {
  stopSpeech();
  if (!synthesis) {
    setFeedback(playFeedback, "This browser does not support speech playback.", true);
    return;
  }
  setFeedback(playFeedback);
  playbackMode = mode;
  updatePlayer();
  speakCurrent();
}

function speakCurrent() {
  const nextUtterance = new SpeechSynthesisUtterance(lesson.sentences[activeIndex].english);
  if (englishVoices.length === 0) refreshVoices();
  const voice = resolveVoice();
  if (voice) nextUtterance.voice = voice;
  nextUtterance.lang = voice?.lang ?? "en-US";
  nextUtterance.rate = Number(speed.value);
  utterance = nextUtterance;
  followSpokenWords(nextUtterance, rows[activeIndex].words);

  nextUtterance.onend = () => {
    if (utterance !== nextUtterance) return;
    utterance = null;
    clearSpokenWord();
    if (playbackMode === "single") {
      stopSpeech();
      return;
    }
    pendingSpeech = window.setTimeout(() => {
      pendingSpeech = undefined;
      if (!looping) {
        if (activeIndex === lesson.sentences.length - 1) {
          stopSpeech();
          return;
        }
        selectSentence(activeIndex + 1);
      }
      speakCurrent();
    }, 750);
  };
  nextUtterance.onerror = () => {
    if (utterance !== nextUtterance) return;
    utterance = null;
    stopSpeech();
    const message = voice && !voice.localService
      ? "Could not play the online voice. Check your connection or choose an offline voice."
      : "Could not play the voice. Check your device’s English voice settings and try again.";
    setFeedback(playFeedback, message, true);
  };
  try {
    synthesis.speak(nextUtterance);
  } catch {
    stopSpeech();
    setFeedback(playFeedback, "Could not play speech in this browser.", true);
  }
}

function moveSentence(offset: number) {
  const index = activeIndex + offset;
  if (index < 0 || index >= lesson.sentences.length) return;
  selectSentence(index);
  if (playbackMode) startSpeech(playbackMode);
}

function createLesson(event: SubmitEvent) {
  event.preventDefault();
  const text = source.value.trim();
  const sentences = parseText(text, showSpeakers.checked);
  if (!sentences.length) {
    setFeedback(editorFeedback, "Enter at least one English sentence.", true);
    source.focus();
    return;
  }
  if (sentences.length > 300) {
    setFeedback(editorFeedback, "Each lesson can contain up to 300 sentences.", true);
    return;
  }
  applyLesson({ source: text, sentences });
}

applyTheme();
synthesis?.addEventListener("voiceschanged", refreshVoices);
refreshVoices();
editor.open = !mobile.matches;
source.value = lesson.source;
showSpeakers.checked = lesson.sentences.some(({ speaker }) => speaker);
updateCount();
renderLesson();

themeToggle.addEventListener("click", () => {
  preferences.theme = preferences.theme === "light" ? "dark" : "light";
  applyTheme();
  savePreferences();
});
voiceSelect.addEventListener("change", () => {
  preferences.voiceURI = voiceSelect.value;
  updateVoiceSource();
  savePreferences();
  if (playFeedback.classList.contains("is-error")) setFeedback(playFeedback);
  if (playbackMode) startSpeech(playbackMode);
});
source.addEventListener("input", () => {
  updateCount();
  setFeedback(editorFeedback);
});
source.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    editorForm.requestSubmit();
  }
});
clearSource.addEventListener("click", () => {
  source.value = "";
  showSpeakers.checked = false;
  updateCount();
  setFeedback(editorFeedback);
  source.focus();
});
loadSample.addEventListener("click", () => applyLesson(sampleLesson()));
editorForm.addEventListener("submit", createLesson);

play.addEventListener("click", () => playbackMode ? stopSpeech() : startSpeech("continuous"));
previous.addEventListener("click", () => moveSentence(-1));
next.addEventListener("click", () => moveSentence(1));
repeat.addEventListener("click", () => {
  looping = !looping;
  updatePlayer();
});
speed.addEventListener("change", () => {
  if (playbackMode) startSpeech(playbackMode);
});
window.addEventListener("pagehide", stopSpeech);
window.addEventListener("resize", () => {
  positionUnderline(highlightedWord, Number(underlineMotion?.currentTime ?? 0));
});
