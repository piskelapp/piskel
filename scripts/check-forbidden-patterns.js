#!/usr/bin/env node

/**
 * Checks the TypeScript rules Biome doesn't cover, and that src/js stays
 * free of the old module system.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC_JS = path.join(ROOT, 'src/js');
const LIB = path.join(SRC_JS, 'lib') + path.sep;

const FORBIDDEN = [
  { name: '@ts-nocheck', pattern: /@ts-nocheck/ },
  { name: '@ts-expect-error', pattern: /@ts-expect-error/ },
  { name: 'as unknown as', pattern: /\bas\s+unknown\s+as\b/ },
  { name: 'field!: declaration', pattern: /^\s*(?:[a-z]+\s+)*[\w$]+!\s*:/ }
];

// Reading pixels back from a canvas. Browsers that resist fingerprinting
// alter what these return, so src/js keeps its pixels in memory and only
// draws them on canvases. src/js/lib isn't checked: gif.js reads a canvas
// context when given one, and libgif.js reads the canvas it draws GIF
// frames on.
const CANVAS_READ = /\.(getImageData|toDataURL|toBlob|convertToBlob|readPixels)\(/;

// Files that still read pixels back from a canvas. This list may only
// shrink: a listed file that no longer reads one fails the check.
const CANVAS_READ_ALLOWLIST = [
  'src/js/controller/settings/exportimage/MiscExportController.ts',
  'src/js/controller/settings/exportimage/PngExportController.ts',
  'src/js/main.ts',
  'src/js/rendering/frame/BackgroundImageFrameRenderer.ts',
  'src/js/utils/BlobUtils.ts',
  'src/js/utils/CanvasUtils.ts',
  'src/js/utils/FrameUtils.ts',
  'src/js/utils/serialization/Serializer.ts',
  'src/js/utils/serialization/arraybuffer/ArrayBufferSerializer.ts'
];

// Imports that climb out of the importing file's folder.
const PARENT_IMPORT = /(?:\bfrom|^\s*import|\bimport\()\s*"(\.\.\/[^"]*)"/g;

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, files);
    } else {
      files.push(fullPath);
    }
  }
  return files;
}

const errors = [];
const report = (file, line, message) => {
  errors.push(`${path.relative(ROOT, file)}:${line}: ${message}`);
};

const canvasReaders = new Set();

const checked = [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'tests/unit-tests'))];

for (const file of checked) {
  const isVendorCode = file.startsWith(LIB) && !file.endsWith('.d.ts');
  if (isVendorCode) {
    continue;
  }

  if (file.startsWith(SRC_JS) && file.endsWith('.js')) {
    report(file, 1, 'src/js only contains TypeScript outside of src/js/lib');
  }

  if (!/\.(ts|js)$/.test(file)) {
    continue;
  }

  fs.readFileSync(file, 'utf-8')
    .split('\n')
    .forEach((text, index) => {
      for (const { name, pattern } of FORBIDDEN) {
        if (pattern.test(text)) {
          report(file, index + 1, `forbidden pattern: ${name}`);
        }
      }
      if (file.startsWith(SRC_JS) && CANVAS_READ.test(text)) {
        const relativePath = path.relative(ROOT, file);
        canvasReaders.add(relativePath);
        if (!CANVAS_READ_ALLOWLIST.includes(relativePath)) {
          report(file, index + 1, 'reads pixels back from a canvas, keep them in memory instead');
        }
      }
      if (text.includes('$.namespace')) {
        report(file, index + 1, 'forbidden pattern: $.namespace');
      }
      for (const [, spec] of text.matchAll(PARENT_IMPORT)) {
        const target = path.resolve(path.dirname(file), spec);
        if (target.startsWith(SRC_JS + path.sep)) {
          report(file, index + 1, `relative import of src/js, use "@/": ${spec}`);
        }
      }
    });
}

for (const relativePath of CANVAS_READ_ALLOWLIST) {
  if (!canvasReaders.has(relativePath)) {
    errors.push(`${relativePath}: no longer reads pixels back from a canvas, remove it from CANVAS_READ_ALLOWLIST`);
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}
