import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const palette = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');
const styles = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
const definitions = (source: string) =>
  Object.fromEntries(
    [...source.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((match) => [match[1], match[2]]),
  );

it('keeps palette literals and theme-specific selectors out of component styles', () => {
  expect(styles).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\s*\(/i);
  expect(styles).not.toMatch(/data-theme|--color-|prefers-color-scheme/);
});

it('resolves every component and derived token in both themes without missing values or cycles', () => {
  const [light, dark] = palette.split(":root[data-theme='dark']");
  for (const overrides of ['', dark]) {
    const tokens = { ...definitions(light), ...definitions(overrides), ...definitions(styles) };
    const resolve = (name: string, path: string[] = []) => {
      expect(tokens, `Missing token ${name}`).toHaveProperty(name);
      expect(path, `Circular token ${[...path, name].join(' → ')}`).not.toContain(name);
      for (const match of tokens[name].matchAll(/var\((--[\w-]+)/g))
        resolve(match[1], [...path, name]);
    };
    for (const name of Object.keys(tokens)) resolve(name);
    for (const match of styles.matchAll(/var\((--[\w-]+)/g)) resolve(match[1]);
  }
});
