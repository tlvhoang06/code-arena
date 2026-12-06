import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import catalog from './ui-catalog.json';

const SRC_ROOT = path.resolve(__dirname, '../..');

function resolveAliasPath(importPath: string): string | null {
  if (!importPath.startsWith('@/')) {
    return null;
  }
  const relative = importPath.slice(2);
  const basePath = path.join(SRC_ROOT, relative);
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    path.join(basePath, 'index.ts'),
    path.join(basePath, 'index.tsx'),
  ];

  return candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile()) ?? null;
}

function listTsxBasenames(dirPath: string): string[] {
  return fs
    .readdirSync(dirPath)
    .filter((file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'))
    .map((file) => file.replace(/\.tsx$/, ''))
    .sort();
}

describe('ui-catalog.json 2-way integrity', () => {
  it('contains non-empty designTokens and forbiddenPatterns', () => {
    expect(Object.keys(catalog.designTokens).length).toBeGreaterThan(0);
    expect(catalog.forbiddenPatterns.length).toBeGreaterThan(0);
  });

  it('forward check: every @/ importPath in layouts, components, and assets resolves on disk', () => {
    const entries = [...catalog.layouts, ...catalog.components];
    expect(entries.length).toBeGreaterThan(0);

    for (const entry of entries) {
      expect(
        resolveAliasPath(entry.importPath),
        `Expected importPath "${entry.importPath}" for ${entry.name} to resolve to a file`
      ).not.toBeNull();

      expect(
        resolveAliasPath(entry.directImportPath),
        `Expected directImportPath "${entry.directImportPath}" for ${entry.name} to resolve to a file`
      ).not.toBeNull();
    }

    expect(
      resolveAliasPath(catalog.assets.localAssetsPath),
      `Expected assets.localAssetsPath "${catalog.assets.localAssetsPath}" to resolve to a file`
    ).not.toBeNull();

    for (const asset of catalog.assets.registeredAssets as Array<{ importPath?: string; name?: string }>) {
      if (asset.importPath?.startsWith('@/')) {
        expect(
          resolveAliasPath(asset.importPath),
          `Expected registered asset "${asset.name ?? asset.importPath}" to resolve on disk`
        ).not.toBeNull();
      }
    }
  });

  it('reverse check: every .tsx primitive in shared/ui and shared/layouts is registered in ui-catalog.json', () => {
    const uiDir = path.join(SRC_ROOT, 'shared/ui');
    const layoutsDir = path.join(SRC_ROOT, 'shared/layouts');

    const registeredUiNames = new Set(catalog.components.map((item) => item.name));
    const registeredLayoutNames = new Set(catalog.layouts.map((item) => item.name));

    for (const baseName of listTsxBasenames(uiDir)) {
      expect(
        registeredUiNames.has(baseName),
        `Primitive shared/ui/${baseName}.tsx is missing from ui-catalog.json components`
      ).toBe(true);
    }

    for (const baseName of listTsxBasenames(layoutsDir)) {
      expect(
        registeredLayoutNames.has(baseName),
        `Layout shared/layouts/${baseName}.tsx is missing from ui-catalog.json layouts`
      ).toBe(true);
    }
  });

  it('keeps light --ca-bg-subtle token synced with theme.css', () => {
    const themeCss = fs.readFileSync(path.join(SRC_ROOT, 'shared/styles/theme.css'), 'utf8');
    const lightBlockMatch = themeCss.match(/html\[data-theme="light"\]\s*\{([\s\S]*?)\}/);
    expect(lightBlockMatch).not.toBeNull();

    const subtleMatch = lightBlockMatch?.[1].match(/--ca-bg-subtle:\s*(#[0-9a-fA-F]+);/);
    expect(subtleMatch?.[1].toLowerCase()).toBe(
      catalog.designTokens.surfaces['--ca-bg-subtle'].light.toLowerCase()
    );
  });

  it('zero-network guard: shared/ui, shared/assets, and ui-blocks.css contain no external URLs, scripts, or network calls', () => {
    const collectFiles = (dir: string, exts: Set<string>): string[] => {
      if (!fs.existsSync(dir)) return [];
      const results: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          results.push(...collectFiles(full, exts));
        } else if (
          entry.isFile() &&
          exts.has(path.extname(entry.name)) &&
          !entry.name.includes('.test.')
        ) {
          results.push(full);
        }
      }
      return results;
    };

    const scanTargets = [
      ...collectFiles(path.join(SRC_ROOT, 'shared/ui'), new Set(['.ts', '.tsx', '.css'])),
      ...collectFiles(path.join(SRC_ROOT, 'shared/assets'), new Set(['.ts', '.tsx', '.svg', '.css'])),
      path.join(SRC_ROOT, 'shared/styles/ui-blocks.css'),
    ].filter((filePath) => fs.existsSync(filePath));

    expect(scanTargets.length).toBeGreaterThan(0);

    const forbiddenPatterns: Array<{ label: string; regex: RegExp }> = [
      { label: 'external URL', regex: /https?:\/\//i },
      { label: 'fetch()', regex: /\bfetch\s*\(/ },
      { label: 'XMLHttpRequest', regex: /\bXMLHttpRequest\b/ },
      { label: 'WebSocket', regex: /\bnew\s+WebSocket\b/ },
      { label: 'axios', regex: /\baxios\b/ },
      { label: '<script> tag', regex: /<script\b/i },
    ];

    for (const filePath of scanTargets) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const stripped = raw
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '')
        .replaceAll('http://www.w3.org/2000/svg', '');

      for (const { label, regex } of forbiddenPatterns) {
        expect(
          regex.test(stripped),
          `Zero-network guard violated (${label}) in ${path.relative(SRC_ROOT, filePath)}`
        ).toBe(false);
      }
    }
  });
});
