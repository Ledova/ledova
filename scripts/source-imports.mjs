import { readdir } from 'node:fs/promises';
import path from 'node:path';

export const SOURCE_FILE = /\.(tsx?|jsx?|mjs|cjs)$/;
const TEST_FILE = /(?:\.(?:test|spec)\.[cm]?[jt]sx?$|^testSupport\.[jt]sx?$)/;
const TEST_DIRECTORIES = new Set(['tests', '__tests__', '__fixtures__', 'testSupport']);

export async function* sourceFiles(directory, ignore = new Set(), skipTests = false) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (ignore.has(entry.name) || (skipTests && TEST_DIRECTORIES.has(entry.name))) continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(full, ignore, skipTests);
    else if (entry.isFile() && SOURCE_FILE.test(entry.name) && (!skipTests || !TEST_FILE.test(entry.name))) yield full;
  }
}

export function sourceImports(ts, text, filename) {
  const kind = /\.[jt]sx$/.test(filename) ? ts.ScriptKind.TSX : undefined;
  return sourceFileImports(ts, ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true, kind));
}
export function sourceFileImports(ts, source) {
  const imports = [];

  function add(node) {
    if (!node || !ts.isStringLiteralLike(node)) return;
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    imports.push({ specifier: node.text, line: line + 1 });
  }

  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) add(node.moduleSpecifier);
    else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      add(node.moduleReference.expression);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      add(node.argument.literal);
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    ) {
      add(node.arguments[0]);
    }
    ts.forEachChild(node, visit);
  }

  visit(source);
  return imports;
}
