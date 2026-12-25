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

test('Warm Editorial theme tokens keep Light, Dark, and Violet control text at WCAG AA contrast', () => {
  assert.ok(contrast('ffffff', '145f57') >= 4.5, 'light primary/active controls need white-on-deep-pine contrast');
  assert.ok(contrast('1e1d1a', 'faf8f4') >= 4.5, 'light primary ink on warm ivory needs readable contrast');
  assert.ok(contrast('545047', 'f1ede4') >= 4.5, 'light secondary controls need readable text');
  assert.ok(contrast('5e594f', 'e5e0d6') >= 4.5, 'disabled light primary action needs readable text');
  assert.ok(contrast('5e594f', 'ede9e0') >= 4.5, 'disabled light secondary action needs readable text');
  assert.ok(contrast('a61f34', 'ffffff') >= 4.5, 'light danger outline controls need readable text');
  assert.ok(contrast('ffffff', 'b42339') >= 4.5, 'solid editorial crimson buttons need readable white text');
  assert.ok(contrast('5c3b09', 'fdf6e7') >= 4.5, 'light sidebar notice title needs readable contrast');
  assert.ok(contrast('6e4b14', 'fdf6e7') >= 4.5, 'light sidebar notice body needs readable contrast');
  assert.ok(contrast('1f4a44', 'eef3f2') >= 4.5, 'light modal info notice needs readable contrast');
  assert.ok(contrast('2b2925', 'ede7dc') >= 4.5, 'light queue sequence badges need readable contrast');
  assert.ok(contrast('f4f0e8', '181715') >= 4.5, 'dark primary ink on warm charcoal needs readable contrast');
  assert.ok(contrast('ffffff', '1a786d') >= 4.5, 'dark primary/active controls need white-on-pine contrast');
  assert.ok(contrast('ffffff', '634bc0') >= 4.5, 'violet primary/active controls need readable white text');
  assert.ok(contrast('8d263b', 'fff1f3') >= 4.5, 'error notices need readable text on every theme');
});

test('Warm Editorial layout fixes single-row toolbar, Light tokens, reduced-motion, and card grid', () => {
  assert.match(source, /\.qd-toolbar select\{[^}]*width:auto/);
  assert.doesNotMatch(source, /\.qd-search input,select\{width:100%/);
  assert.match(source, /\.qd-theme-light\{[^}]*--qd-canvas:#faf8f4/);
  assert.match(source, /\.qd-theme-light\{[^}]*--qd-warn-bg:#fdf6e7/);
  assert.match(source, /\.qd-theme-light\{[^}]*--qd-notice-bg:#eef3f2/);
  assert.match(source, /\.qd-theme-light\{[^}]*--qd-seq-bg:#ede7dc/);
  assert.match(source, /\.qd-items\{display:grid;gap:10px;overflow:auto;padding:0 24px 18px\}/);
  assert.match(source, /@media\(prefers-reduced-motion:reduce\)/);
});
