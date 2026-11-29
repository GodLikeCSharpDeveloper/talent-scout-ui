import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const palette = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');
const styles = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
const [lightPalette, darkPalette] = palette.split(":root[data-theme='dark']");
const runtimeTokens = ['--radix-select-trigger-width', '--radix-select-content-available-height'];

const definitions = (source: string): Record<string, string> =>
  Object.fromEntries(
    [...source.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((match) => [match[1], match[2]]),
  );

function unresolvedTokens(overrides: string) {
  const tokens = {
    ...definitions(lightPalette),
    ...definitions(overrides),
    ...definitions(styles),
  };
  const problems: string[] = [];
  const resolve = (name: string, path: string[] = []) => {
    if (runtimeTokens.includes(name)) return;
    if (path.includes(name))
      return void problems.push(`Circular token ${[...path, name].join(' → ')}`);
    if (!(name in tokens)) return void problems.push(`Missing token ${name}`);
    for (const match of tokens[name].matchAll(/var\((--[\w-]+)/g))
      resolve(match[1], [...path, name]);
  };
  Object.keys(tokens).forEach((name) => resolve(name));
  [...styles.matchAll(/var\((--[\w-]+)/g)].forEach((match) => resolve(match[1]));
  return [...new Set(problems)];
}

describe('theme tokens', () => {
  it('keeps palette literals and theme-specific selectors out of component styles', () => {
    // Act
    const componentStyles = styles;

    // Assert
    expect(componentStyles).not.toMatch(/#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\s*\(/i);
    expect(componentStyles).not.toMatch(/data-theme|--color-|prefers-color-scheme/);
  });

  it.each([
    ['light', ''],
    ['dark', darkPalette],
  ])(
    'resolves every component and derived token in the %s theme without missing values or cycles',
    (_, overrides) => {
      // Act
      const problems = unresolvedTokens(overrides);

      // Assert
      expect(problems).toEqual([]);
    },
  );

  it('uses only runtime tokens that Radix Select provides', () => {
    // Act
    const used = [
      ...new Set([...styles.matchAll(/var\((--radix-[\w-]+)/g)].map((match) => match[1])),
    ];

    // Assert
    expect(used.every((name) => runtimeTokens.includes(name))).toBe(true);
  });
});
