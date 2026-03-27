# Roman Audio Pipeline

Projet prêt à ouvrir dans VS Code pour transformer un roman en segments audio labellisés.

## Stack

- Node.js + Express
- OpenAI pour la segmentation et la labellisation
- ElevenLabs pour la génération audio
- n8n pour l'orchestration no-code
- Docker Compose pour lancer l'ensemble

## Ce que fait le projet

1. Ingestion d'un texte brut
2. Découpage en chapitres et en phrases
3. Labellisation automatique par phrase
4. Export JSON et CSV
5. Génération audio phrase par phrase via ElevenLabs

## Structure

```txt
roman-audio-pipeline/
├── docker-compose.yml
├── .env.example
├── README.md
├── app/
│   ├── package.json
│   └── src/
├── n8n/
│   └── workflows/
└── data/
    ├── input/
    └── output/
```

## Pré-requis

- Docker + Docker Compose
- VS Code
- Une clé OpenAI
- Une clé ElevenLabs
- Un voice ID ElevenLabs

## Démarrage rapide

```bash
cp .env.example .env
code .
docker compose up -d
```

Ensuite :

- API locale : `http://localhost:3000`
- n8n : `http://localhost:5678`

## Installation locale sans Docker

```bash
cd app
npm install
cp ../.env.example ../.env
npm run dev
```

## Endpoints utiles

### Santé

```bash
curl http://localhost:3000/health
```

### Pipeline complet

```bash
curl -X POST http://localhost:3000/api/pipeline/run \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Mon Roman",
    "text": "Chapitre 1\nIl faisait nuit. Elle entra dans la pièce.\n\nChapitre 2\nLe téléphone sonna.",
    "generateAudio": false
  }'
```

### Segmentation + labels seulement

```bash
curl -X POST http://localhost:3000/api/pipeline/annotate \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Mon Roman",
    "text": "Chapitre 1\nIl faisait nuit. Elle entra dans la pièce."
  }'
```

### Audio à partir d'un JSON annoté

```bash
curl -X POST http://localhost:3000/api/pipeline/audio \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Mon Roman",
    "segments": [
      {
        "chapter": 1,
        "sentenceIndex": 1,
        "text": "Il faisait nuit.",
        "segmentType": "description",
        "intention": "mystere",
        "emotion": "neutre",
        "pace": "lent",
        "pauseMs": 300
      }
    ]
  }'
```

## Sorties

Les fichiers sont écrits dans `data/output/<slug>/` :

- `annotations.json`
- `annotations.csv`
- `audio/001.mp3`, `002.mp3`, etc.
- `manifest.json`

## Workflow n8n inclus

Le fichier `n8n/workflows/roman-audio-pipeline.json` est fourni comme base d'import.

Dans n8n :

1. Crée un nouveau workflow
2. Importe le JSON
3. Vérifie l'URL du webhook et les ports
4. Lance le flux avec un `POST` vers le webhook n8n

## Remarques

- Le prompt OpenAI est volontairement strict pour retourner du JSON exploitable.
- Pour un roman entier, traite par chapitre ou par lot pour éviter les payloads trop gros.
- Le projet privilégie la simplicité et la lisibilité avant l'optimisation.
