// Tiny test harness that runs on Node or on macOS's built-in JavaScriptCore (jsc).
const out = typeof print === 'function' ? print : console.log;
let passed = 0;
const failures = [];

export async function loadJSON(path) {
  if (typeof readFile === 'function') return JSON.parse(readFile(path));
  const fs = await import('node:fs');
  return JSON.parse(fs.readFileSync(path, 'utf8'));
}

export function test(name, fn) {
  try {
    fn();
    passed++;
    out(`  ✓ ${name}`);
  } catch (e) {
    failures.push(name);
    out(`  ✗ ${name}\n      ${e.message}`);
  }
}

export function eq(a, b, msg = '') {
  const A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) throw new Error(`${msg} expected ${B}, got ${A}`);
}
export function ok(v, msg = 'expected truthy') {
  if (!v) throw new Error(msg);
}

export function section(name) {
  out(`\n${name}`);
}

export function finish() {
  out(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) throw new Error(`Failing tests: ${failures.join('; ')}`);
}
