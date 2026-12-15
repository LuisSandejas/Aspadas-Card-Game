// Scans every player facing string in the game for dashes.
// The old tongue of Aspadas has no use for them: no em dash, no en dash,
// and no words bound together by a hyphen.
import ts from "typescript";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const roots = ["src/engine", "src/data", "src/ui", "src/net", "src/game"];
const files = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.tsx?$/.test(f)) files.push(p);
  }
};
roots.forEach(walk);

// Attributes and calls whose strings are code, not prose.
const CODE_ATTRS = new Set(["className", "d", "id", "key", "fill", "stroke", "transform", "href", "viewBox", "points", "type", "mode", "filter", "mask", "clipPath", "gradientTransform", "patternTransform", "fontFamily", "textAnchor", "dominantBaseline", "strokeLinecap", "strokeLinejoin", "strokeDasharray", "preserveAspectRatio", "role", "kind"]);
const bad = /[—–]|[A-Za-z]-[A-Za-z]/;
let problems = 0;

for (const file of files) {
  const src = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const report = (node, text) => {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
    console.log(`${file}:${line + 1}: ${JSON.stringify(text.trim().slice(0, 120))}`);
    problems++;
  };
  const isCode = (node) => {
    // markup, style sheets and lists of class names are code, whatever they hold
    const raw = node.getText();
    if (/[{}<>]|^.@/.test(raw)) return true;
    if (/^[`"'][a-z0-9 ${}.-]*[`"']$/.test(raw.replace(/\$\{[^}]*\}/g, " "))) return true;
    for (let p = node.parent; p; p = p.parent) {
      if (ts.isJsxAttribute(p)) return CODE_ATTRS.has(p.name.getText()) || /^(style|on[A-Z])/.test(p.name.getText());
      if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) return true;
      if (ts.isPropertyAssignment(p) && /^(className|d|fill|stroke|transform|mode|kind|type|id)$/.test(p.name.getText())) return true;
      if (ts.isCallExpression(p) && /(querySelector|getElementById|classList|addEventListener|removeEventListener|setAttribute|play|createElement|getItem|setItem|use|postMessage|send|on)$/.test(p.expression.getText())) return true;
      if (ts.isElementAccessExpression(p) || ts.isBinaryExpression(p) && /===|!==|==/.test(p.operatorToken.getText())) return true;
      if (ts.isCaseClause(p)) return true;
      if (ts.isBlock(p) || ts.isSourceFile(p) || ts.isJsxElement(p)) break;
    }
    return false;
  };
  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (bad.test(node.text) && /\s/.test(node.text) && !isCode(node)) report(node, node.text);
    } else if (ts.isTemplateExpression(node)) {
      const parts = [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(" ");
      if (/[—–]/.test(parts) || (/[A-Za-z]-[A-Za-z]/.test(parts) && /\s/.test(parts) && !isCode(node))) report(node, parts);
    } else if (ts.isJsxText(node)) {
      if (bad.test(node.text)) report(node, node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}
if (problems) {
  console.log(`\n${problems} line(s) still bear a dash.`);
  process.exit(1);
}
console.log("No dashes found in the words of the game.");
