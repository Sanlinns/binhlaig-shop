/* Binhlaig Shop – project-wide theme-aware logo migration.
 * Run from the project root. Preview: node update-binhlaig-logo.cjs
 * Apply: node update-binhlaig-logo.cjs --apply
 */
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const root = process.cwd();
const apply = process.argv.includes("--apply");
if (!fs.existsSync(path.join(root, "app/layout.tsx")) || !fs.existsSync(path.join(root, "package.json"))) {
  throw new Error("Run this script from the Binhlaig Shop project root.");
}
const ts = require(require.resolve("typescript", { paths: [root] }));
const target = "components/branding/BinhlaigLogo.tsx";
const component = `import Image, { type ImageProps } from "next/image";

const LIGHT_LOGO = "/binhlaig-logo.webp";
const DARK_LOGO = "/bg_darkmode.png";

type Props = Omit<ImageProps, "src" | "className" | "priority" | "preload"> & {
  className?: string;
  priority?: boolean;
};

/** Uses the existing next-themes .dark class; works during SSR and on theme changes. */
export default function BinhlaigLogo({ className = "", priority, ...props }: Props) {
  return (
    <>
      <Image {...props} src={LIGHT_LOGO} className={\`\${className} dark:hidden!\`} loading={priority ? "eager" : props.loading} />
      <Image {...props} src={DARK_LOGO} className={\`\${className} hidden! dark:block!\`} loading={priority ? "eager" : props.loading} />
    </>
  );
}
`;
const importLine = 'import BinhlaigLogo from "@/components/branding/BinhlaigLogo";\n';
const known = [
  "app/page.tsx", "app/(auth)/sign-in/page.tsx", "app/dashboard/pos/page.tsx",
  "components/pos/POSHeader.tsx", "components/pos/MiniShopPOS.tsx",
  "components/purchases/PurchaseAccess.tsx", "components/purchases/ui.tsx",
  "components/sidebar/dashboard-header.tsx", "components/sidebar/DashboardShell.tsx",
  "components/pos/POSLockScreen.tsx", "components/products/checker/ProductChecker.tsx"
];
const changes = new Map();
const warnings = [];
const source = (name, value) => ts.createSourceFile(name, value, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function assertSyntax(name, value) {
  const diagnostics = source(name, value).parseDiagnostics;
  if (diagnostics.length) throw new Error(name + ": " + ts.flattenDiagnosticMessageText(diagnostics[0].messageText, " "));
}
function getSrc(node, sf) {
  const attr = node.attributes.properties.find(a => ts.isJsxAttribute(a) && a.name.getText(sf) === "src");
  if (!attr || !attr.initializer) return null;
  return { attr, value: attr.initializer.getText(sf) };
}
function isLogo(value, name) {
  return /^(?:["']\/(?:bg_darkmode\.png|binhlaig-logo\.webp|shopLogo\.jpg)["']|\{\s*BRAND_LOGO(?:_LIGHT|_DARK)?\s*\})$/.test(value)
    || (name === "app/(auth)/sign-in/page.tsx" && /^\{\s*(brandLogo|shopLogo)\s*\}$/.test(value));
}
function addImport(s) {
  if (s.includes(importLine.trim())) return s;
  const directive = s.match(/^(?:\uFEFF)?\s*["']use client["'];?\s*\r?\n/);
  if (directive) return s.slice(0, directive[0].length) + importLine + s.slice(directive[0].length);
  return importLine + s;
}
function migrateImages(name, s) {
  const sf = source(name, s);
  const nodes = [];
  function visit(node) {
    if (ts.isJsxSelfClosingElement(node) && ["Image", "img"].includes(node.tagName.getText(sf))) {
      const src = getSrc(node, sf);
      if (src && isLogo(src.value, name)) nodes.push({node, ...src});
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
  const edits = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i], start = n.node.getStart(sf), end = n.node.getEnd();
    const following = nodes[i+1];
    let finalEnd = end;
    // Previous phase used adjacent Light/Dark Image elements; consolidate them.
    if (following && /LIGHT|binhlaig-logo/.test(n.value) && /DARK|bg_darkmode/.test(following.value)
      && /^\s*$/.test(s.slice(end, following.node.getStart(sf)))) {
      finalEnd = following.node.getEnd(); i++;
    }
    let replacement = s.slice(start, end);
    const attrStart = n.attr.getFullStart() - start;
    const attrEnd = n.attr.getEnd() - start;
    replacement = replacement.slice(0, attrStart) + replacement.slice(attrEnd);
    replacement = replacement.replace(/^<(Image|img)\b/, "<BinhlaigLogo")
      .replace(/\s+dark:hidden!?\b/g, "")
      .replace(/\s+dark:block!?\b/g, "");
    edits.push({start, end:finalEnd, replacement});
  }
  for (const e of edits.reverse()) s = s.slice(0,e.start) + e.replacement + s.slice(e.end);
  if (edits.length) {
    // Remove now-unused logo literals. The sign-in font, layout and login logic are preserved.
    for (const id of ["BRAND_LOGO","BRAND_LOGO_LIGHT","BRAND_LOGO_DARK","brandLogo","shopLogo"]) {
      const re = new RegExp("^\\s*const " + id + ' = "[^"\\r\\n]*";[ \\t]*\\r?\\n', "m");
      const declaration = s.match(re);
      if (declaration) {
        const without = s.replace(re, "\n");
        if (!new RegExp("\\b"+id+"\\b").test(without)) s = without;
      }
    }
    const noImageImport = s.replace(/^import Image from "next\/image";[ \t]*\r?\n/m, "");
    if (!/\bImage\b/.test(noImageImport)) s = noImageImport;
    s = s.replace(/\{\/\* The embedded image keeps this page portable as a single file\. \*\/\}/g, "");
    s = addImport(s);
  }
  return s;
}
function addHeaderLogo(name, s) {
  if (s.includes("<BinhlaigLogo")) return s;
  let next = s;
  if (name === "components/sidebar/dashboard-header.tsx") {
    if (s.includes("<Breadcrumb aria-label=") && s.includes("</Breadcrumb>")) {
      next = s.replace(/(<Breadcrumb aria-label=)/, '<div className="flex min-w-0 flex-1 items-center gap-3">\n        <BinhlaigLogo alt="Binhlaig" width={32} height={32} className="size-8 shrink-0 rounded-lg object-contain"/>\n        $1')
        .replace("</Breadcrumb>", "</Breadcrumb>\n      </div>");
    }
  } else if (name === "components/sidebar/DashboardShell.tsx") {
    next = s.replace(/(<NavLink href="\/dashboard" className=")([^"]+)(">binhlaig\.<\/NavLink>)/,
      (_,a,b,c) => a + "flex items-center gap-2 " + b + '"><BinhlaigLogo alt="" width={32} height={32} className="size-8 shrink-0 rounded-lg object-contain"/>binhlaig.</NavLink>');
  } else if (name === "components/pos/POSLockScreen.tsx") {
    next = s.replace(/<Store size=\{23\}\s*\/>/, '<BinhlaigLogo alt="" width={40} height={40} className="size-10 rounded-lg object-contain"/>');
    if (next !== s && !/<Store\b/.test(next)) next = next.replace(/\bStore,\s*/, "");
  } else if (name === "components/products/checker/ProductChecker.tsx") {
    next = s.replace(/(<div><h1 className="text-xl font-bold sm:text-2xl">Product Checker)/,
      '<BinhlaigLogo alt="" width={36} height={36} className="size-9 shrink-0 rounded-lg object-contain"/>$1');
  } else return s;
  if (next === s) warnings.push(name + ": header layout differs; add BinhlaigLogo manually if needed.");
  return next === s ? s : addImport(next);
}
for (const name of known) {
  const file = path.join(root,name);
  if (!fs.existsSync(file)) { warnings.push(name + ": not found"); continue; }
  const original = fs.readFileSync(file,"utf8");
  const updated = addHeaderLogo(name,migrateImages(name,original));
  assertSyntax(name,updated);
  if (updated !== original) changes.set(name,{original,updated});
  else if (!updated.includes("<BinhlaigLogo")) warnings.push(name + ": no matching logo; inspect manually.");
}
// Report additional local brand references without altering unknown UI or receipt layouts.
const exempt = new Set([...known, target, "components/pos/POSReceipt.tsx", "components/settings/receipt/ReceiptPreview.tsx"]);
function inspectLocal(dir) {
  for (const entry of fs.readdirSync(path.join(root,dir), {withFileTypes:true})) {
    const name = dir + "/" + entry.name;
    if (entry.isDirectory()) { if (name !== "app/api") inspectLocal(name); continue; }
    if (!entry.isFile() || exempt.has(name) || !/\.(tsx|jsx|css)$/.test(name)) continue;
    const content = fs.readFileSync(path.join(root,name),"utf8");
    if (/bg_darkmode\.png|binhlaig-logo\.webp|shopLogo\.jpg/.test(content))
      warnings.push(name + ": additional logo reference; inspect manually.");
  }
}
for (const dir of ["app","components"]) if (fs.existsSync(path.join(root,dir))) inspectLocal(dir);
assertSyntax(target, component);
const componentPath = path.join(root,target);
const existing = fs.existsSync(componentPath) ? fs.readFileSync(componentPath,"utf8") : null;
if (existing !== null && existing !== component) throw new Error(target + " already contains different code; merge manually rather than overwriting.");
if (existing === null) changes.set(target,{original:null,updated:component});
for (const asset of ["public/binhlaig-logo.webp","public/bg_darkmode.png"]) {
  if (!fs.existsSync(path.join(root,asset))) warnings.push("Missing logo asset: "+asset);
}
console.log(apply ? "Apply mode" : "Preview (no files changed)");
for(const name of changes.keys()) console.log("  "+name);
for(const warning of warnings) console.warn("WARNING: "+warning);
if(!apply) { console.log("Run again with --apply to write these changes."); process.exit(0); }
if(warnings.some(w=>w.startsWith("Missing logo asset"))) throw new Error("Add both logo assets to public/ before applying.");
if(!changes.size) { console.log("Already updated."); process.exit(0); }
// Keep timestamped copies outside the source tree, so they are not accidentally committed.
const backup = fs.mkdtempSync(path.join(os.tmpdir(),"binhlaig-logo-backup-"));
for(const [name,{original}] of changes) if(original!==null) {
  const dest = path.join(backup,name); fs.mkdirSync(path.dirname(dest),{recursive:true}); fs.writeFileSync(dest,original);
}
const written=[];
try{
  for(const [name,{updated}] of changes){
    const dest=path.join(root,name); fs.mkdirSync(path.dirname(dest),{recursive:true}); fs.writeFileSync(dest,updated); written.push(name);
  }
}catch(error){
  for(const name of written.reverse()){
    const {original}=changes.get(name), dest=path.join(root,name);
    if(original===null) fs.rmSync(dest,{force:true}); else fs.writeFileSync(dest,original);
  }
  throw error;
}
console.log("Updated "+changes.size+" files. Backup: "+backup);
console.log("Run npm run build and review git diff before committing.");
