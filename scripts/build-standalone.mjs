import { readFileSync, writeFileSync, readdirSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(rootDir, 'dist');

const distFiles = readdirSync(distDir);
const jsFile = distFiles.find((f) => f.endsWith('.js'));
const cssFile = distFiles.find((f) => f.endsWith('.css'));

if (!jsFile || !cssFile) {
  throw new Error(`Expected built .js and .css in dist/, found: ${distFiles.join(', ')}`);
}

const css = readFileSync(join(distDir, cssFile), 'utf8');
const rawJs = readFileSync(join(distDir, jsFile), 'utf8');
// Escape any literal closing </script sequence so HTML parser never truncates the inline script
const safeJs = rawJs.replace(/<\/script/gi, '<\\/script');

const template = readFileSync(join(rootDir, 'src', 'template.html'), 'utf8');
const standaloneHtml = template
  .replace('<!-- INJECT_CSS -->', () => `<style>\n${css}\n</style>`)
  .replace('<!-- INJECT_JS -->', () => `<script>\n${safeJs}\n</script>`);

// Write self-contained HTML to both root index.html (works via file:// in Finder!) and dist/index.html
writeFileSync(join(rootDir, 'index.html'), standaloneHtml, 'utf8');
writeFileSync(join(distDir, 'index.html'), standaloneHtml, 'utf8');
copyFileSync(join(rootDir, 'embed-demo.html'), join(distDir, 'embed-demo.html'));

console.log(
  `Built standalone single-file index.html (${(standaloneHtml.length / 1024).toFixed(1)} KB) -> root & dist/`
);
