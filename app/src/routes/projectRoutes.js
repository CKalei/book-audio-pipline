import { Router } from 'express';
import { randomUUID } from 'crypto';
import { projectRepo } from '../services/projectRepository.js';

const router = Router();

router.get('/', async (req, res) => {
  try { res.json(await projectRepo.list()); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', async (req, res) => {
  try {
    const p = await projectRepo.get(req.params.id);
    if (!p) return res.status(404).json({ error: 'Projet introuvable.' });
    res.json(p);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', async (req, res) => {
  try {
    const { title } = req.body;
    if (!title) return res.status(400).json({ error: 'title requis.' });
    const p = await projectRepo.save({ id: randomUUID(), title, status: 'draft' });
    res.json(p);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', async (req, res) => {
  try {
    const existing = await projectRepo.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Projet introuvable.' });
    const updated = await projectRepo.save({ ...existing, ...req.body, id: req.params.id });
    res.json(updated);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', async (req, res) => {
  try {
    await projectRepo.delete(req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

export default router;
