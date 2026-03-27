import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const config = {
  port: Number(process.env.APP_PORT || 3000),
  // Clés IA par provider (depuis .env)
  openaiApiKey:  process.env.OPENAI_API_KEY,
  groqApiKey:    process.env.GROQ_API_KEY,
  mistralApiKey: process.env.MISTRAL_API_KEY,
  geminiApiKey:  process.env.GEMINI_API_KEY,
  openaiModel:   process.env.OPENAI_MODEL || 'gpt-4.1-mini',
  // ElevenLabs
  elevenlabsApiKey:  process.env.ELEVENLABS_API_KEY,
  elevenlabsVoiceId: process.env.ELEVENLABS_VOICE_ID,
  dataDir: path.resolve(__dirname, '../../../data'),
};
