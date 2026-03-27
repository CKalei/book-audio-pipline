import path from 'path';
import fs from 'fs-extra';
import slugify from 'slugify';

export function makeProjectSlug(title = 'roman') {
  return `${slugify(title, { lower: true, strict: true })}-${Date.now()}`;
}

export async function ensureRunDirectories(baseDataDir, slug) {
  const runDir = path.join(baseDataDir, 'output', slug);
  const audioDir = path.join(runDir, 'audio');
  await fs.ensureDir(audioDir);
  return { runDir, audioDir };
}

export async function writeJson(filePath, data) {
  await fs.writeJson(filePath, data, { spaces: 2 });
}

export async function writeTextFile(filePath, text) {
  await fs.writeFile(filePath, text, 'utf8');
}
