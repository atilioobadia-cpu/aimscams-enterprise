"use strict";

// The validator reports paths and categories only; it never prints scanned values.
const fs = require("node:fs");
const file = process.argv[2];
if (!file || process.argv.length !== 3) {
  console.error("Usage: node scripts/scan-validator.cjs <scan.json>");
  process.exit(2);
}

let scan;
try {
  const stat = fs.statSync(file);
  if (!stat.isFile() || stat.size > 20 * 1024 * 1024) throw new Error("invalid size");
  scan = JSON.parse(fs.readFileSync(file, "utf8"));
} catch {
  console.error("REJECT: unreadable, oversized or invalid JSON; contents withheld.");
  process.exit(1);
}

const findings = new Set();
const warnings = new Set();
const flag = (field, kind) => findings.add(`${field}: ${kind}`);
const warn = (field, kind) => warnings.add(`${field}: ${kind}`);
const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
if (!object(scan)) {
  console.log("REJECT\n$: schema");
  process.exit(1);
}
if (Object.hasOwn(scan, "refused")) flag("$", "refused scan");
if (scan.schemaVersion !== 1) flag("$.schemaVersion", "unsupported schema version");
if (scan.possibleUnrecognizedGrid !== false) flag("$.possibleUnrecognizedGrid", "grid warning or invalid value");
const required = {
  capturedAt: "string", origin: "string", pathname: "string", hashPath: "string",
  hash: "string", title: "string", viewport: "object", landmarks: "array",
  controls: "array", optionLists: "array", grids: "array", navigation: "array",
  headings: "array", toolbars: "array", dialogs: "array", statesText: "array",
  messages: "array", measurements: "object", measurementVariants: "object",
  redactionReport: "object", limitations: "array", possibleSensitive: "array"
};
for (const [key, type] of Object.entries(required)) {
  const value = scan[key];
  const valid = type === "array" ? Array.isArray(value) :
    type === "object" ? object(value) : typeof value === type;
  if (!valid) flag(`$.${key}`, "schema");
}
for (const key of ["landmarks", "controls", "optionLists", "grids", "navigation", "headings", "toolbars", "dialogs", "statesText", "messages"]) {
  if (Array.isArray(scan[key])) scan[key].forEach((item, i) => {
    if (!object(item)) flag(`$.${key}[${i}]`, "schema");
  });
}
if (Array.isArray(scan.optionLists)) scan.optionLists.forEach((item, i) => {
  if (object(item) && (!Number.isInteger(item.count) || item.count < 0 || !Array.isArray(item.entries) ||
    item.entries.some((entry) => typeof entry !== "string"))) flag(`$.optionLists[${i}]`, "schema");
});
if (Array.isArray(scan.grids)) scan.grids.forEach((item, i) => {
  if (object(item) && (!Number.isInteger(item.rowCount) || item.rowCount < 0 ||
    !Array.isArray(item.headers) || !Array.isArray(item.cellShapes))) flag(`$.grids[${i}]`, "schema");
});
if (!Array.isArray(scan.breadcrumb) && typeof scan.breadcrumb !== "string") flag("$.breadcrumb", "schema");
if (Array.isArray(scan.possibleSensitive)) scan.possibleSensitive.forEach((entry, i) => {
  if (typeof entry !== "string") flag(`$.possibleSensitive[${i}]`, "schema");
  else if (/^result\.(?:title|breadcrumb|messages|statesText)(?:\.|\[|$)/.test(entry))
    flag(`$.possibleSensitive[${i}]`, "scanner warning in sensitive field");
  else warn(`$.possibleSensitive[${i}]`, "scanner warning");
});

const patterns = [
  ["email", /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i],
  ["phone", /(?:\+?\d[\d\s().-]{6,}\d)/],
  ["long digit sequence", /\d{6,}/],
  ["UUID", /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i],
  ["currency", /(?:[$€£]|\b(?:TZS|USD|EUR|KES)\b)\s*[\d,.]+|[\d,.]+\s*(?:TZS|USD|EUR|KES)\b/i],
  ["national identifier", /\b(?:national\s*id|nida|identity\s*(?:number|no)|passport\s*(?:number|no))\s*[:#-]?\s*[A-Z0-9-]{4,}\b/i]
];
const nameLike = /\b[A-Z][a-z]+(?:\s+(?:(?:of|the|and)\s+)?[A-Z][a-z]+){1,2}\b/;
const allowedKeys = new Set([
  ...Object.keys(required), "schemaVersion", "breadcrumb", "possibleUnrecognizedGrid", "tag", "role", "label", "ariaLabel",
  "title", "disabled", "visible", "name", "id", "type", "required", "readOnly", "placeholder", "maxLength",
  "min", "max", "pattern", "inputMode", "rect", "width", "height", "left", "top", "owner", "count", "entries",
  "reason", "headers", "text", "sort", "alignment", "rowCount", "cellShapes", "value", "path", "userMenu",
  "depth", "expanded", "current", "active", "iconMeasurement", "icons", "classes", "badge", "className",
  "buttons", "kind", "field", "fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing",
  "textTransform", "minWidth", "maxWidth", "padding", "margin", "gap", "borderWidth", "borderRadius",
  "boxShadow", "zIndex", "color", "backgroundColor", "transitionDuration", "transitionTimingFunction",
  "outline", "boxSizing", "display", "alignItems", "justifyContent", "flexDirection", "overflow", "cursor",
  "maskedPatterns", "excludedRecordElements", "omittedOptionLists", "excludedBySelector", "signature", "measurement",
  "body", "label", "gridHeader", "gridCell", "gridRow", "button", "input", "select", "tab", "panelTitle",
  "headerBar", "sidebar", "navRow", "dialog", "badge"
]);
function inspect(value, field, root) {
  if (typeof value === "string") {
    const cssBorder = /\.borderWidth$/.test(field) &&
      /^(?:\d{1,4}(?:\.\d{1,20})?(?:px|em|rem|pt|%)?(?:\s+|$)){1,4}$/.test(value.trim());
    const signature = /^(\$\.measurementVariants\.[A-Za-z]+\[\d+\]\.signature)$/.test(field)
      ? value.replace(/(^|\.)ng-tns-c\d+-\d+(?=\.|$)/g, "$1[generated-class]")
      : value;
    if (signature !== value) warn(field, "generated class identifier; review");
    for (const [kind, expression] of patterns) {
      if (kind === "phone" && field === "$.capturedAt" &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) continue;
      if (cssBorder && (kind === "phone" || kind === "long digit sequence")) continue;
      if (expression.test(signature)) flag(field, kind);
    }
    if (nameLike.test(value)) {
      if (["messages", "statesText", "title", "breadcrumb"].includes(root)) flag(field, "name-like text");
      else if (["headings", "navigation", "controls", "toolbars", "dialogs", "optionLists"].includes(root) ||
        (root === "grids" && /\.headers\[/.test(field))) warn(field, "name-like text");
    }
  } else if (Array.isArray(value)) {
    value.forEach((item, i) => inspect(item, `${field}[${i}]`, root));
  } else if (object(value)) {
    Object.entries(value).forEach(([key, item], i) => {
      const safeKey = allowedKeys.has(key) ? key : `<key-${i}>`;
      for (const [kind, expression] of patterns) if (expression.test(key)) flag(`${field}.${safeKey}`, `${kind} in key`);
      inspect(item, `${field}.${safeKey}`, root || key);
    });
  }
}
inspect(scan, "$", "");
if (findings.size) {
  console.log("REJECT");
  for (const finding of [...findings].sort()) console.log(finding);
  process.exitCode = 1;
} else {
  console.log(warnings.size ? "PASS WITH WARNINGS" : "PASS: schema and privacy checks");
}
for (const warning of [...warnings].sort()) console.log(`WARNING ${warning}`);
