import { Router } from 'express';
import { generateAudioOnly, regenerateSegmentAudio, runAnnotationPipeline, runFullPipeline, runTranslationPipeline } from '../services/pipelineService.js';

const router = Router();

router.post('/translate', async (req, res) => {
  try {
    const { title, text, provider } = req.body;
    if (!title || !text) return res.status(400).json({ error: 'title et text sont requis.' });
    const result = await runTranslationPipeline({ title, text, provider });
    return res.json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/annotate', async (req, res) => {
  try {
    const { title, text, provider } = req.body;
    if (!title || !text) return res.status(400).json({ error: 'title et text sont requis.' });
    const result = await runAnnotationPipeline({ title, text, provider });
    return res.json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/run', async (req, res) => {
  try {
    const { title, text, generateAudio, provider } = req.body;
    if (!title || !text) return res.status(400).json({ error: 'title et text sont requis.' });
    const result = await runFullPipeline({ title, text, generateAudio, provider });
    return res.json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/segment-audio', async (req, res) => {
  try {
    const { slug, segment, index } = req.body;
    if (!slug || !segment || index == null) return res.status(400).json({ error: 'slug, segment et index sont requis.' });
    const result = await regenerateSegmentAudio({ slug, segment, index });
    return res.json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/audio', async (req, res) => {
  try {
    const { title, segments } = req.body;
    if (!title || !Array.isArray(segments) || segments.length === 0) {
      return res.status(400).json({ error: 'title et segments sont requis.' });
    }
    const result = await generateAudioOnly({ title, segments });
    return res.json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
