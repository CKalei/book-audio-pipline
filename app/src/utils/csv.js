import { stringify } from 'csv-stringify/sync';
import fs from 'fs-extra';

export async function writeSegmentsCsv(filePath, segments) {
  const csv = stringify(segments, {
    header: true,
    columns: [
      'chapter',
      'sentenceIndex',
      'text',
      'segmentType',
      'intention',
      'emotion',
      'pace',
      'pauseMs'
    ]
  });

  await fs.writeFile(filePath, csv, 'utf8');
}
