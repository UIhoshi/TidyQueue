const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const source = fs.readFileSync(require.resolve('../src/content/content.js'), 'utf8');

function luminance(hex) {
  const channels = hex.match(/[\da-f]{2}/gi)
    .map((channel) => parseInt(channel, 16) / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(first, second) {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

test('Precision Studio theme tokens keep Light, Dark, and Midnight Indigo text at WCAG AA contrast', () => {
  // Light — Precision Alabaster
  assert.ok(contrast('ffffff', '1d4ed8') >= 4.5, 'light primary/active controls need white-on-cobalt contrast');
  assert.ok(contrast('0f172a', 'f8fafc') >= 4.5, 'light primary ink on alabaster needs readable contrast');
  assert.ok(contrast('475569', 'f1f5f9') >= 4.5, 'light secondary controls need readable text');
  assert.ok(contrast('475569', 'e2e8f0') >= 4.5, 'disabled light primary action needs readable text');
  assert.ok(contrast('b91c1c', 'ffffff') >= 4.5, 'light danger outline controls need readable text');
  assert.ok(contrast('ffffff', 'b91c1c') >= 4.5, 'solid crimson buttons need readable white text');
  assert.ok(contrast('78350f', 'fffbeb') >= 4.5, 'light sidebar notice title needs readable contrast');
  assert.ok(contrast('92400e', 'fffbeb') >= 4.5, 'light sidebar notice body needs readable contrast');
  assert.ok(contrast('1e3a8a', 'eff6ff') >= 4.5, 'light modal info notice needs readable contrast');
  assert.ok(contrast('991b1b', 'fef2f2') >= 4.5, 'light error notices need readable text');
  assert.ok(contrast('0f172a', 'e2e8f0') >= 4.5, 'light queue sequence badges need readable contrast');

  // Dark — Precision Obsidian
  assert.ok(contrast('f1f5f9', '0f1115') >= 4.5, 'dark primary ink on obsidian needs readable contrast');
  assert.ok(contrast('ffffff', '2563eb') >= 4.5, 'dark primary/active controls need white-on-cobalt contrast');
  assert.ok(contrast('fde68a', '251d11') >= 4.5, 'dark sidebar notice title needs readable contrast');
  assert.ok(contrast('bfdbfe', '162033') >= 4.5, 'dark modal info notice needs readable contrast');
  assert.ok(contrast('fecaca', '2a1519') >= 4.5, 'dark error notices need readable text');

  // Midnight Indigo (violet key)
  assert.ok(contrast('f4f3ff', '11101c') >= 4.5, 'midnight indigo primary ink needs readable contrast');
  assert.ok(contrast('ffffff', '5b46d9') >= 4.5, 'midnight indigo primary/active controls need readable white text');
  assert.ok(contrast('fecdd3', '2d1622') >= 4.5, 'midnight indigo error notices need readable text');
});

test('Precision Studio layout fixes adaptive toolbar, Light tokens, reduced-motion, and card grid', () => {
  assert.match(source, /\.qd-toolbar select\{[^}]*width:auto/);
  assert.doesNotMatch(source, /\.qd-search input,select\{width:100%/);
  assert.match(source, /\.qd-theme-light\{[^}]*--qd-canvas:#f8fafc/);
  assert.match(source, /\.qd-theme-light\{[^}]*--qd-warn-bg:#fffbeb/);
  assert.match(source, /\.qd-theme-light\{[^}]*--qd-notice-bg:#eff6ff/);
  assert.match(source, /\.qd-theme-light\{[^}]*--qd-error-bg:#fef2f2/);
  assert.match(source, /\.qd-theme-light\{[^}]*--qd-seq-bg:#e2e8f0/);
  assert.match(source, /\.qd-items\{display:grid;gap:10px;overflow:auto;padding:0 24px 18px/);
  assert.match(source, /@media\(prefers-reduced-motion:reduce\)/);
});
