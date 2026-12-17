const WORDS = {
  deepseek: 'DeepSeek',
  flash: 'Flash',
  free: 'Free',
  kimi: 'Kimi',
  code: 'Code',
  big: 'Big',
  pickle: 'Pickle',
  claude: 'Claude',
  haiku: 'Haiku',
  sonnet: 'Sonnet',
  opus: 'Opus',
  glm: 'GLM',
  qwen: 'Qwen',
  nemotron: 'Nemotron',
  super: 'Super',
  vl: 'VL',
  flint: 'Flint',
  beam: 'Beam',
  openrouter: 'OpenRouter',
  auto: 'Auto',
  thinkingmachines: 'Thinking Machines',
  inkling: 'Inkling',
  small: 'Small',
  ollama: 'Ollama',
  gpt: 'GPT',
  mini: 'Mini',
  nano: 'Nano',
  max: 'Max',
  pro: 'Pro',
  lite: 'Lite',
  gemini: 'Gemini',
  gemma: 'Gemma',
  llama: 'Llama',
  mistral: 'Mistral',
  codestral: 'Codestral',
  grok: 'Grok',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  google: 'Google',
  xai: 'xAI',
  meta: 'Meta',
};

function cap(token) {
  const mapped = WORDS[token.toLowerCase()];
  if (mapped) return mapped;
  if (/^\d+b$/i.test(token)) return token.toUpperCase();
  return token.charAt(0).toUpperCase() + token.slice(1);
}

/** Turn a raw model id into a readable label, e.g. claude-haiku-5-5 -> Claude Haiku 5.5 */
export function modelLabel(id) {
  const raw = String(id || '').trim();
  if (!raw) return '';
  const parts = raw
    .replace(/:free$/i, '-free')
    .split(/[/\-_:]+/)
    .filter(Boolean);
  const tokens = [];
  for (let i = 0; i < parts.length; i++) {
    const current = parts[i];
    const next = parts[i + 1];
    if (/^\d+$/.test(current) && next && /^\d+$/.test(next)) {
      tokens.push(`${current}.${next}`);
      i++;
    } else {
      tokens.push(cap(current));
    }
  }
  return tokens.join(' ');
}

const FREE_RE = /(^|[-_/:\s])free($|[-_/:\s])/i;
const LOCAL_PROVIDERS = new Set(['ollama', 'lmstudio', 'llamacpp', 'local', 'llamafile']);

export function isFreeModel(modelId, provider) {
  if (FREE_RE.test(String(modelId || ''))) return true;
  const normalized = String(provider || '').toLowerCase().replace(/[^a-z]/g, '');
  return LOCAL_PROVIDERS.has(normalized);
}
