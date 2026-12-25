#!/usr/bin/env node
/**
 * Synchronizes `<repo>/library/components.json` strictly from the registered
 * `MOTION_LIBRARY_COMPONENTS` and `MOTION_REPRODUCTION_COMPONENTS` array
 * declarations in `remotion/src/library/registry.ts` (never unused imports).
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const remotionRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(remotionRoot, '..');
const registryPath = path.join(remotionRoot, 'src', 'library', 'registry.ts');
const outputPath = path.join(repoRoot, 'library', 'components.json');

function evalAstLiteral(node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isNumericLiteral(node)) {
    return Number(node.text);
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken) {
    return -evalAstLiteral(node.operand);
  }
  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.map(evalAstLiteral);
  }
  if (ts.isObjectLiteralExpression(node)) {
    const obj = {};
    for (const prop of node.properties) {
      if (ts.isPropertyAssignment(prop)) {
        const key =
          ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)
            ? prop.name.text
            : prop.name.getText();
        obj[key] = evalAstLiteral(prop.initializer);
      }
    }
    return obj;
  }
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression?.(node)) {
    return evalAstLiteral(node.expression);
  }
  throw new Error(`Unsupported AST node in meta literal: kind=${node.kind} text=${node.getText()}`);
}

function extractMetaFromFile(filePath) {
  const sourceText = fs.readFileSync(filePath, 'utf8');
  const sf = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    const isExported = stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!isExported) continue;
    for (const decl of stmt.declarationList.declarations) {
      if (ts.isIdentifier(decl.name) && decl.name.text === 'meta' && decl.initializer) {
        return evalAstLiteral(decl.initializer);
      }
    }
  }
  throw new Error(`No exported 'meta' constant found in ${filePath}`);
}

function collectRegisteredFiles() {
  const src = fs.readFileSync(registryPath, 'utf8');
  const sf = ts.createSourceFile(registryPath, src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);

  // Map local imported identifier -> resolved .tsx path
  const identToFile = new Map();
  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
    const spec = stmt.moduleSpecifier.text;
    if (!spec.startsWith('./')) continue;
    const targetFile = path.resolve(path.dirname(registryPath), `${spec}.tsx`);
    const bindings = stmt.importClause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      for (const el of bindings.elements) {
        identToFile.set(el.name.text, targetFile);
      }
    }
  }

  function extractArrayFiles(arrayConstName) {
    const files = [];
    for (const stmt of sf.statements) {
      if (!ts.isVariableStatement(stmt)) continue;
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || decl.name.text !== arrayConstName) continue;
        if (!decl.initializer || !ts.isArrayLiteralExpression(decl.initializer)) continue;
        for (const elem of decl.initializer.elements) {
          if (!ts.isObjectLiteralExpression(elem)) continue;
          for (const prop of elem.properties) {
            if (
              ts.isPropertyAssignment(prop) &&
              ts.isIdentifier(prop.name) &&
              prop.name.text === 'meta' &&
              ts.isIdentifier(prop.initializer)
            ) {
              const file = identToFile.get(prop.initializer.text);
              if (!file) {
                throw new Error(`Unable to resolve imported meta identifier '${prop.initializer.text}'`);
              }
              files.push(file);
            }
          }
        }
      }
    }
    return files;
  }

  return {
    componentFiles: extractArrayFiles('MOTION_LIBRARY_COMPONENTS'),
    reproductionFiles: extractArrayFiles('MOTION_REPRODUCTION_COMPONENTS'),
  };
}

const {componentFiles, reproductionFiles} = collectRegisteredFiles();
const components = componentFiles.map(extractMetaFromFile);
const reproductions = reproductionFiles.map(extractMetaFromFile);

const payload = {
  schemaVersion: 1,
  generatedFrom: 'remotion/src/library/registry.ts',
  components,
  reproductions,
};

fs.mkdirSync(path.dirname(outputPath), {recursive: true});
const tmpPath = `${outputPath}.${process.pid}.tmp`;
fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
fs.renameSync(tmpPath, outputPath);
console.log(
  `Synced ${components.length} components and ${reproductions.length} reproductions -> ${path.relative(repoRoot, outputPath)}`,
);
