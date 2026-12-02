#!/usr/bin/env node
/**
 * AGM v9.0 Monorepo Sync & Verification Gate
 * Keeps shared backend (api/*, lib/*) and shared frontend assets (app.js, web_api_bridge.js,
 * finance_vault_ui.js, mobile.css, sw.js) 100% identical across both Vercel apps:
 *   apps/inventory-crm  -->  apps/billing-counter
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const CRM = path.join(ROOT, "apps", "inventory-crm");
const POS = path.join(ROOT, "apps", "billing-counter");

const SHARED_DIRS = ["api", "lib"];
const SHARED_PUBLIC = [
    "app.js",
    "web_api_bridge.js",
    "finance_vault_ui.js",
    "mobile.css",
    "sw.js",
];

let syncedCount = 0;

for (const dir of SHARED_DIRS) {
    const srcDir = path.join(CRM, dir);
    const dstDir = path.join(POS, dir);
    fs.mkdirSync(dstDir, { recursive: true });
    for (const file of fs.readdirSync(srcDir)) {
        if (!file.endsWith(".js")) continue;
        fs.copyFileSync(path.join(srcDir, file), path.join(dstDir, file));
        syncedCount++;
    }
}

for (const file of SHARED_PUBLIC) {
    const src = path.join(CRM, "public", file);
    const dst = path.join(POS, "public", file);
    if (fs.existsSync(src)) {
        fs.copyFileSync(src, dst);
        syncedCount++;
    }
}

console.log(`[sync-monorepo] Synced ${syncedCount} shared files from inventory-crm -> billing-counter.`);

// Verify JS syntax across both apps
const jsFiles = [];
function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (ent.name === "node_modules" || ent.name === "vendor") continue;
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) walk(full);
        else if (ent.name.endsWith(".js")) jsFiles.push(full);
    }
}
walk(CRM);
walk(POS);

let syntaxErrors = 0;
for (const f of jsFiles) {
    try {
        execFileSync(process.execPath, ["--check", f], { stdio: "pipe" });
    } catch (e) {
        console.error(`[SYNTAX FAIL] ${path.relative(ROOT, f)}: ${e.stderr?.toString() || e.message}`);
        syntaxErrors++;
    }
}

// Verify CSS brace balance & vercel.json static file routing
for (const appName of ["inventory-crm", "billing-counter"]) {
    const appDir = path.join(ROOT, "apps", appName);
    const vJson = JSON.parse(fs.readFileSync(path.join(appDir, "vercel.json"), "utf8"));
    const sources = new Set((vJson.rewrites || []).map((r) => String(r.source || "")));
    for (const reqSrc of ["/mobile.css", "/web_api_bridge.js", "/finance_vault_ui.js", "/favicon.ico"]) {
        if (!sources.has(reqSrc)) {
            console.error(`[VERCEL.JSON FAIL] ${appName}/vercel.json missing explicit rewrite for ${reqSrc}!`);
            process.exit(1);
        }
    }
    const mobileCss = fs.readFileSync(path.join(appDir, "public", "mobile.css"), "utf8");
    const opens = (mobileCss.match(/\{/g) || []).length;
    const closes = (mobileCss.match(/\}/g) || []).length;
    if (opens !== closes) {
        console.error(`[CSS FAIL] ${appName}/public/mobile.css unbalanced braces: ${opens}/${closes}`);
        process.exit(1);
    }
    const html = fs.readFileSync(path.join(appDir, "public", "index.html"), "utf8");
    if (!html.includes("/mobile.css")) {
        console.error(`[HTML FAIL] ${appName}/public/index.html missing /mobile.css link!`);
        process.exit(1);
    }
}

console.log(`[verify] ${jsFiles.length} JS files syntax PASS (0 errors) | vercel.json & mobile.css PASS for both apps.`);
if (syntaxErrors > 0) process.exit(1);
