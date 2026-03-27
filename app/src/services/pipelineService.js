import path from 'path';
import { config } from '../config.js';
import { annotateText, translateAndReview } from './openaiService.js';
import { synthesizeAllSegments, synthesizeSegmentAudio } from './elevenlabsService.js';
import { ensureRunDirectories, makeProjectSlug, writeJson, writeTextFile } from '../utils/file.js';
import { writeSegmentsCsv } from '../utils/csv.js';

export async function runTranslationPipeline({ title, text, provider }) {
  const slug = makeProjectSlug(title);
  const { runDir } = await ensureRunDirectories(config.dataDir, slug);

  const { translatedText, reviewedText } = await translateAndReview(title, text, provider);
  await writeTextFile(path.join(runDir, 'translated.txt'), translatedText);
  await writeTextFile(path.join(runDir, 'reviewed.txt'), reviewedText);

  // Délai avant le prochain appel (annotate) pour respecter les rate-limits
  const INTER_CALL_DELAY = { gemini: 10000, mistral: 35000 };
  const interDelay = INTER_CALL_DELAY[provider?.id] ?? 0;
  if (interDelay) await new Promise(r => setTimeout(r, interDelay));

  return { slug, runDir, translatedText, reviewedText };
}

export async function runAnnotationPipeline({ title, text, provider }) {
  const slug = makeProjectSlug(title);
  const { runDir } = await ensureRunDirectories(config.dataDir, slug);
  const result = await annotateText(title, text, provider);

  await writeJson(path.join(runDir, 'annotations.json'), result);
  await writeSegmentsCsv(path.join(runDir, 'annotations.csv'), result.segments);

  return { slug, runDir, ...result };
}

export async function runFullPipeline({ title, text, generateAudio = true, provider }) {
  const slug = makeProjectSlug(title);
  const { runDir, audioDir } = await ensureRunDirectories(config.dataDir, slug);
  const annotation = await annotateText(title, text, provider);

  await writeJson(path.join(runDir, 'annotations.json'), annotation);
  await writeSegmentsCsv(path.join(runDir, 'annotations.csv'), annotation.segments);

  let manifestSegments = annotation.segments;
  if (generateAudio) {
    manifestSegments = await synthesizeAllSegments(annotation.segments, audioDir);
  }

  const manifest = {
    title, slug,
    createdAt: new Date().toISOString(),
    generateAudio,
    segmentCount: manifestSegments.length,
    segments: manifestSegments
  };

  await writeJson(path.join(runDir, 'manifest.json'), manifest);
  return manifest;
}

export async function regenerateSegmentAudio({ slug, segment, index }) {
  const audioDir = path.join(config.dataDir, 'output', slug, 'audio');
  const fileName = await synthesizeSegmentAudio(segment, audioDir, index);
  return { audioFile: `audio/${fileName}` };
}

export async function generateAudioOnly({ title, segments }) {
  const slug = makeProjectSlug(title);
  const { runDir, audioDir } = await ensureRunDirectories(config.dataDir, slug);
  const manifestSegments = await synthesizeAllSegments(segments, audioDir);

  const manifest = {
    title, slug,
    createdAt: new Date().toISOString(),
    generateAudio: true,
    segmentCount: manifestSegments.length,
    segments: manifestSegments
  };

  await writeJson(path.join(runDir, 'manifest.json'), manifest);
  await writeJson(path.join(runDir, 'annotations.json'), { title, segments });
  await writeSegmentsCsv(path.join(runDir, 'annotations.csv'), segments);

  return manifest;
}
