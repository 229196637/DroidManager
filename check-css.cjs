const css = require('fs').readFileSync('dist/assets/index-D-saf1Mi.css', 'utf8');
console.log('bg-background:', css.includes('bg-background'));
console.log('color-background:', css.includes('color-background'));
console.log('.flex:', css.includes('.flex'));
console.log('h-screen:', css.includes('h-screen'));
console.log('oklch:', css.includes('oklch'));
console.log('CSS length:', css.length);

// Extract a sample of the CSS around bg-background if it exists
const idx = css.indexOf('bg-background');
if (idx >= 0) {
  console.log('bg-background context:', css.substring(Math.max(0, idx - 50), idx + 100));
}

// Check for color-background
const idx2 = css.indexOf('color-background');
if (idx2 >= 0) {
  console.log('color-background context:', css.substring(Math.max(0, idx2 - 50), idx2 + 100));
}
