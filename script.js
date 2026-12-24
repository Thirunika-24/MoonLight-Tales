const API_MODEL = 'gemini-3.5-flash-lite';
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${API_MODEL}:generateContent`;
const $ = (id) => document.getElementById(id);
const form = $('story-form');
const keyInput = $('api-key');
const keyStatus = $('key-status');
let lastRequest = null;

function getSavedKey() {
  try { return localStorage.getItem('moonlightTalesGeminiKey') || ''; }
  catch { return ''; }
}

function saveKey(value) {
  try {
    if (value) localStorage.setItem('moonlightTalesGeminiKey', value);
    else localStorage.removeItem('moonlightTalesGeminiKey');
    return true;
  } catch { return false; }
}

keyInput.value = getSavedKey();
$('save-key').addEventListener('click', () => {
  const key = keyInput.value.trim();
  if (!saveKey(key)) { keyStatus.textContent = 'This browser could not save the key. You can still use it for this session.'; return; }
  keyStatus.textContent = key ? 'API key saved on this device.' : 'Saved key cleared.';
});

function show(id) { ['empty-state', 'loading-state', 'story-card', 'error-state'].forEach((name) => $(name).hidden = name !== id); }
function languageName(code) { return code === 'ta' ? 'Tamil' : 'English'; }
function errorMessage(error) {
  const message = String(error?.message || error);
  if (/401|403|api key|unauthenticated|permission/i.test(message)) return 'That API key was not accepted. Check it in API settings and try again.';
  if (/429|quota|limit|resource exhausted/i.test(message)) return 'The story limit has been reached for this key. Please try again later or use another key.';
  return `We could not open the story box. ${message}`;
}

async function createStory(request) {
  const apiKey = getSavedKey() || keyInput.value.trim();
  if (!apiKey) throw new Error('Please add your Gemini API key in API settings first.');
  const prompt = `Write a gentle, imaginative bedtime story for children aged 5-9. Use exactly 150-200 words. Include a short, charming title on the first line, then the story. Do not add labels, notes, markdown, or a word count. The hero is: ${request.hero}. The place is: ${request.place}. The moral to show through the plot is: ${request.moral}. Write entirely in ${languageName(request.language)}.`;
  let response;
  try {
    response = await fetch(`${API_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: .85, maxOutputTokens: 500 } })
    });
  } catch { throw new Error('The network request failed. Check your internet connection and try again.'); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || `Request failed (${response.status}).`);
  const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('').trim();
  if (!text) throw new Error('The story box returned an empty story. Please try again.');
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  let title = lines.shift().replace(/^#+\s*/, '').replace(/^title:\s*/i, '').replace(/^\*\*(.*?)\*\*$/, '$1').trim();
  let story = lines.join('\n\n').trim();
  if (!story) { story = title; title = 'Moonlight Tales'; }
  return { title: title || 'Moonlight Tales', story };
}

async function openBox(request) {
  lastRequest = request; show('loading-state');
  try {
    const result = await createStory(request);
    $('story-title').textContent = result.title;
    $('story-text').textContent = result.story;
    $('read-aloud').dataset.language = request.language;
    show('story-card');
  } catch (error) { $('error-state').textContent = errorMessage(error); show('error-state'); }
}

form.addEventListener('submit', (event) => { event.preventDefault(); const data = new FormData(form); openBox({ hero: data.get('hero').trim(), place: data.get('place').trim(), moral: data.get('moral').trim(), language: data.get('language') }); });
$('another-story').addEventListener('click', () => { if (lastRequest) openBox(lastRequest); });
$('read-aloud').addEventListener('click', () => {
  if (!('speechSynthesis' in window)) { $('error-state').textContent = 'Read aloud is not supported in this browser.'; show('error-state'); return; }
  window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(`${$('story-title').textContent}. ${$('story-text').textContent}`); utterance.lang = $('read-aloud').dataset.language === 'ta' ? 'ta-IN' : 'en-IN'; window.speechSynthesis.speak(utterance);
});
