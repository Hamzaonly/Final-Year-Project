import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const filePath = path.resolve(__dirname, '../firebase-applet-config.json');

if (!fs.existsSync(filePath)) {
  fs.writeFileSync(filePath, '{}');
  console.log('Created dummy firebase-applet-config.json to prevent build failures');
} else {
  console.log('Using existing firebase-applet-config.json');
}
