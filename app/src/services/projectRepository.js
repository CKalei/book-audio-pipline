/**
 * projectRepository — adaptateur JSON local.
 * Pour brancher une base de données, remplace les fonctions ci-dessous
 * par des appels Prisma / Mongoose / Knex etc., en gardant la même interface.
 */

import fs from 'fs-extra';
import path from 'path';
import { config } from '../config.js';

const PROJECTS_DIR = path.join(config.dataDir, 'projects');
const INDEX_FILE   = path.join(PROJECTS_DIR, 'index.json');

async function readIndex() {
  await fs.ensureFile(INDEX_FILE);
  try { return JSON.parse(await fs.readFile(INDEX_FILE, 'utf8')) || []; }
  catch { return []; }
}

async function writeIndex(index) {
  await fs.ensureDir(PROJECTS_DIR);
  await fs.writeJson(INDEX_FILE, index, { spaces: 2 });
}

function makeMeta(p) {
  return {
    id:           p.id,
    title:        p.title,
    status:       p.status,
    provider:     p.provider ? { id: p.provider.id, model: p.provider.model } : null,
    createdAt:    p.createdAt,
    updatedAt:    p.updatedAt,
    segmentCount: p.segments?.length ?? 0,
    audioSlug:    p.audioSlug ?? null,
  };
}

export const projectRepo = {
  /** Retourne la liste légère de tous les projets (metadata). */
  async list() {
    return readIndex();
  },

  /** Retourne le projet complet (textes, segments…). */
  async get(id) {
    const file = path.join(PROJECTS_DIR, `${id}.json`);
    if (!await fs.pathExists(file)) return null;
    return fs.readJson(file);
  },

  /** Crée ou met à jour un projet (full payload). */
  async save(project) {
    await fs.ensureDir(PROJECTS_DIR);
    const now  = new Date().toISOString();
    const full = { ...project, updatedAt: now };
    if (!full.createdAt) full.createdAt = now;

    // Fichier complet
    await fs.writeJson(path.join(PROJECTS_DIR, `${full.id}.json`), full, { spaces: 2 });

    // Mise à jour de l'index
    const index = await readIndex();
    const idx   = index.findIndex(p => p.id === full.id);
    if (idx >= 0) index[idx] = makeMeta(full);
    else          index.unshift(makeMeta(full));
    await writeIndex(index);

    return full;
  },

  /** Supprime un projet (index + fichier complet). */
  async delete(id) {
    await fs.remove(path.join(PROJECTS_DIR, `${id}.json`));
    const index = await readIndex();
    await writeIndex(index.filter(p => p.id !== id));
  },
};
