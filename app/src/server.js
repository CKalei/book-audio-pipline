import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import pipelineRoutes from './routes/pipelineRoutes.js';
import projectRoutes  from './routes/projectRoutes.js';
import { config } from './config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(express.json({ limit: '10mb' }));

app.use(express.static(path.join(__dirname, '../public')));
app.use('/output', express.static(path.join(config.dataDir, 'output')));

app.get('/api/config', (_req, res) => {
  res.json({
    envKeys: {
      openai:  !!config.openaiApiKey,
      groq:    !!config.groqApiKey,
      mistral: !!config.mistralApiKey,
      gemini:  !!config.geminiApiKey,
    }
  });
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'roman-audio-pipeline', time: new Date().toISOString() });
});

app.use('/api/pipeline', pipelineRoutes);
app.use('/api/projects', projectRoutes);

app.listen(config.port, () => {
  console.log(`UI disponible sur http://localhost:${config.port}`);
});
