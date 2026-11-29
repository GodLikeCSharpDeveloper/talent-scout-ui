import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ts from 'typescript';
import { expect, it } from 'vitest';
import { dictionaries } from './catalog';
import { statusLabels, stages } from '../domain/pipeline';
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}
function translationKeys() {
  const keys = new Set([...Object.values(statusLabels), ...stages.map((stage) => stage.label)]);
  for (const path of files(resolve('src')).filter(
    (p) => p.endsWith('.tsx') && !p.includes('.test.'),
  )) {
    const source = ts.createSourceFile(
      path,
      readFileSync(path, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    function visit(node: ts.Node) {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 't' &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0])
      )
        keys.add(node.arguments[0].text);
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  return keys;
}

it('covers every explicit UI translation key and pipeline label in all three languages', () => {
  // Arrange
  const keys = translationKeys();

  // Act
  const missing = [...keys].filter(
    (key) => !dictionaries.en[key] || !dictionaries.uk[key] || !dictionaries.ru[key],
  );

  // Assert
  expect(missing).toEqual([]);
});
