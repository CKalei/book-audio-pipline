import axios from 'axios';
import fs from 'fs-extra';
import path from 'path';
import { config } from '../config.js';

function mapVoiceSettings(segment) {
  const settings = {
    stability: 0.45,
    similarity_boost: 0.8,
    style: 0.15,
    use_speaker_boost: true
  };

  if (segment.intention === 'tension' || segment.intention === 'urgence') {
    settings.style = 0.45;
    settings.stability = 0.35;
  }

  if (segment.emotion === 'tristesse') {
    settings.stability = 0.6;
    settings.style = 0.2;
  }

  if (segment.pace === 'rapide') {
    settings.stability = 0.3;
  }

  return settings;
}

export async function synthesizeSegmentAudio(segment, audioDir, index) {
  if (!config.elevenlabsApiKey || !config.elevenlabsVoiceId) {
    throw new Error('ELEVENLABS_API_KEY ou ELEVENLABS_VOICE_ID manquant.');
  }

  const url = `https://api.elevenlabs.io/v1/text-to-speech/${config.elevenlabsVoiceId}`;
  const payload = {
    text: segment.text,
    model_id: 'eleven_multilingual_v2',
    voice_settings: mapVoiceSettings(segment)
  };

  const response = await axios.post(url, payload, {
    responseType: 'arraybuffer',
    timeout: 30000,
    headers: {
      'xi-api-key': config.elevenlabsApiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg'
    }
  });

  const fileName = `${String(index).padStart(3, '0')}.mp3`;
  const filePath = path.join(audioDir, fileName);
  await fs.writeFile(filePath, response.data);
  return fileName;
}

const CONCURRENCY = 5;

export async function synthesizeAllSegments(segments, audioDir) {
  const outputs = [];

  for (let i = 0; i < segments.length; i += CONCURRENCY) {
    const batch = segments.slice(i, i + CONCURRENCY);
    const settled = await Promise.allSettled(
      batch.map((segment, j) => synthesizeSegmentAudio(segment, audioDir, i + j + 1))
    );

    settled.forEach((result, j) => {
      const segment = segments[i + j];
      if (result.status === 'fulfilled') {
        outputs.push({ ...segment, audioFile: `audio/${result.value}` });
      } else {
        console.error(`[audio] segment ${i + j + 1} échoué:`, result.reason.message);
        outputs.push({ ...segment, audioFile: null });
      }
    });
  }

  return outputs;
}
