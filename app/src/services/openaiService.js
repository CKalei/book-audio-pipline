import OpenAI from 'openai';
import { config } from '../config.js';

const PROVIDER_CONFIGS = {
  openai:  { baseURL: undefined,                                                   defaultModel: 'gpt-4.1-mini' },
  groq:    { baseURL: 'https://api.groq.com/openai/v1',                            defaultModel: 'llama-3.3-70b-versatile' },
  mistral: { baseURL: 'https://api.mistral.ai/v1',                                 defaultModel: 'mistral-small-latest' },
  gemini:  { baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',  defaultModel: 'gemini-2.0-flash' },
};

// Délai initial de retry par provider (ms)
const RETRY_INITIAL_DELAY = { gemini: 20000, mistral: 35000 };

async function withRetry(fn, maxAttempts = 4, providerId = 'llm') {
  let delay = RETRY_INITIAL_DELAY[providerId] ?? 8000;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const is429 = err?.status === 429 || err?.message?.includes('429');
      if (!is429 || attempt === maxAttempts) throw err;
      console.warn(`[${providerId}] 429 — attente ${delay / 1000}s avant tentative ${attempt + 1}/${maxAttempts}`);
      await new Promise(r => setTimeout(r, delay));
      delay *= 2;
    }
  }
}

const ENV_KEYS = {
  openai:  () => config.openaiApiKey,
  groq:    () => config.groqApiKey,
  mistral: () => config.mistralApiKey,
  gemini:  () => config.geminiApiKey,
};

function makeClient(provider) {
  const cfg    = PROVIDER_CONFIGS[provider?.id] ?? PROVIDER_CONFIGS.openai;
  const envKey = (ENV_KEYS[provider?.id] ?? ENV_KEYS.openai)();
  const key    = provider?.key || envKey;
  if (!key) throw new Error(`Clé API manquante pour ${provider?.id || 'openai'}. Renseigne-la dans .env ou dans l'interface.`);
  const opts = { apiKey: key };
  if (cfg.baseURL) opts.baseURL = cfg.baseURL;
  return {
    client: new OpenAI(opts),
    model: provider?.model || cfg.defaultModel,
  };
}

/**
 * Traduction + révision en UN SEUL appel API.
 * Réduit de 2 → 1 le nombre de requêtes (critique pour les free tiers limités).
 */
export async function translateAndReview(title, text, provider) {
  const { client, model } = makeClient(provider);
  const providerId = provider?.id || 'openai';

  const systemPrompt = `Tu es à la fois traducteur et éditeur littéraire expert.
Effectue ces deux tâches sur le texte anglais fourni :
1. TRADUCTION : traduis fidèlement en français en préservant le style, le ton, la structure des chapitres et la ponctuation française (« »).
2. RÉVISION : à partir de ta traduction, corrige la cohérence des noms de personnages et lieux, le registre, le ton, et les tournures maladroites.

Réponds UNIQUEMENT en JSON valide, sans texte autour :
{"translated":"<traduction brute>","reviewed":"<texte révisé>"}`;

  const userPrompt = `Titre : "${title}"\n\nTexte anglais :\n"""\n${text}\n"""`;

  // response_format selon le provider
  const fmt = providerId === 'gemini' ? null
    : providerId === 'mistral' ? { type: 'json_schema', json_schema: { name: 'translation_result', schema: {
        type: 'object', properties: { translated: { type: 'string' }, reviewed: { type: 'string' } },
        required: ['translated', 'reviewed'], additionalProperties: false
      }}}
    : { type: 'json_schema', json_schema: { name: 'translation_result', strict: true, schema: {
        type: 'object', properties: { translated: { type: 'string' }, reviewed: { type: 'string' } },
        required: ['translated', 'reviewed'], additionalProperties: false
      }}};

  const resp = await withRetry(async () => {
    return client.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userPrompt }
      ],
      ...(fmt ? { response_format: fmt } : {})
    });
  }, 4, providerId);

  const raw = resp.choices[0].message.content;

  // Extraction JSON robuste (Gemini peut ajouter du markdown autour)
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Réponse du modèle non parseable en JSON.');
  const parsed = JSON.parse(match[0]);

  if (!parsed.translated || !parsed.reviewed) {
    throw new Error('Le modèle n\'a pas retourné les deux champs attendus (translated / reviewed).');
  }

  return { translatedText: parsed.translated, reviewedText: parsed.reviewed };
}

const SEGMENT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    segments: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          chapter:      { type: 'integer' },
          sentenceIndex:{ type: 'integer' },
          text:         { type: 'string' },
          segmentType:  { type: 'string', enum: ['narration','dialogue','description','action','introspection'] },
          intention:    { type: 'string', enum: ['calme','tension','mystere','urgence','emotion','exposition'] },
          emotion:      { type: 'string', enum: ['neutre','joie','tristesse','peur','colere','surprise'] },
          pace:         { type: 'string', enum: ['lent','moyen','rapide'] },
          pauseMs:      { type: 'integer', enum: [150, 300, 600] }
        },
        required: ['chapter','sentenceIndex','text','segmentType','intention','emotion','pace','pauseMs']
      }
    }
  },
  required: ['segments']
};

const ANNOTATE_SYSTEM = `Tu reçois un extrait de roman en français. Découpe en phrases et pour chaque phrase retourne :
- chapter (entier), sentenceIndex (entier), text (texte original exact, sans modification)
- segmentType parmi : narration, dialogue, description, action, introspection
- intention parmi : calme, tension, mystere, urgence, emotion, exposition
- emotion parmi : neutre, joie, tristesse, peur, colere, surprise
- pace parmi : lent, moyen, rapide
- pauseMs parmi : 150, 300, 600
IMPORTANT : réponds UNIQUEMENT avec du JSON valide, aucun texte autour. Format exact : {"segments":[...]}`;

/**
 * Construit le response_format adapté à chaque provider.
 *
 * - openai / groq  : json_schema strict (validation côté modèle)
 * - mistral        : json_schema sans strict (non supporté)
 * - gemini         : pas de response_format (non supporté via compat OpenAI)
 *                    → on s'appuie sur le prompt pour obtenir du JSON
 */
function buildResponseFormat(providerId) {
  if (providerId === 'gemini') return null;

  if (providerId === 'mistral') {
    return {
      type: 'json_schema',
      json_schema: { name: 'roman_segments', schema: SEGMENT_SCHEMA }
    };
  }

  // openai + groq (et tout autre provider compatible)
  return {
    type: 'json_schema',
    json_schema: { name: 'roman_segments', strict: true, schema: SEGMENT_SCHEMA }
  };
}

export async function annotateText(title, text, provider) {
  const { client, model } = makeClient(provider);
  const providerId = provider?.id || 'openai';
  const fmt = buildResponseFormat(providerId);

  const params = {
    model,
    messages: [
      { role: 'system', content: ANNOTATE_SYSTEM },
      { role: 'user', content: `Titre : "${title}"\n\nTexte :\n"""\n${text}\n"""` }
    ],
    ...(fmt ? { response_format: fmt } : {})
  };

  const resp = await withRetry(() => client.chat.completions.create(params), 4, provider?.id || 'openai');
  const parsed = JSON.parse(resp.choices[0].message.content);

  return {
    title,
    createdAt: new Date().toISOString(),
    ...parsed,
  };
}
