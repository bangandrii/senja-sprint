import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { mkdirSync, cpSync, writeFileSync, readdirSync } from 'node:fs';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const resolvedOutputDir = resolve(outputDir);

// Create output directory
mkdirSync(resolvedOutputDir, { recursive: true });

// Source directories
const gameSrcDir = join(__dirname, 'game');
const screenshotsSrcDir = join(__dirname, 'screenshots');
const gameDestDir = join(resolvedOutputDir, 'game');
const screenshotsDestDir = join(resolvedOutputDir, 'screenshots');

// Copy game and screenshots recursively
cpSync(gameSrcDir, gameDestDir, { recursive: true, force: true });
cpSync(screenshotsSrcDir, screenshotsDestDir, { recursive: true, force: true });

// Count files copied for success message
function countFiles(dir: string): number {
    let count = 0;
    try {
        const entries = readdirSync(dir, { withFileTypes: true });
        for (const e of entries) {
            if (e.isDirectory()) {
                count += countFiles(join(dir, e.name));
            } else if (e.isFile()) {
                count++;
            }
        }
    } catch {}
    return count;
}

const gameFileCount = countFiles(gameDestDir);
const screenshotCount = countFiles(screenshotsDestDir);

try {
    const dossierBytes = buildDossier(resolvedOutputDir, {
        text_max_bytes: 163840,
        screenshots: { max: 4, max_bytes: 262144 },
        game_max_files: 993,
        game_max_bytes: 50331648,
    });
    writeFileSync(join(resolvedOutputDir, 'dossier.json'), dossierBytes);
    console.log(`Successfully copied ${gameFileCount} game files and ${screenshotCount} screenshots, built dossier.json.`);
} catch (err) {
    if (err instanceof DossierError) {
        console.error(`DossierError: ${err.message}`);
    } else {
        console.error(`Error building dossier: ${(err as Error).message}`);
    }
    process.exit(1);
}
