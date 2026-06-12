/**
 * SK Editor — Gerador de ZIPs de Backup por Plataforma
 * Lê os arquivos REAIS do workspace e gera ZIPs completos em public/downloads/
 *
 * Uso: node scripts/build-zips.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const JSZip = require("jszip");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "public", "downloads");

fs.mkdirSync(OUT, { recursive: true });

// ─── Configurações do app ────────────────────────────────────────────────────
const APP_NAME = "maikon-juridico-pro";
const APP_DISPLAY = "Maikon Jurídico Pro";
const APP_VERSION = "2.8.0";
const APP_BUNDLE = "com.maikons.juridicopro";

// ─── Pastas/arquivos a excluir (exact match ou prefix) ──────────────────────
const EXCLUDE_PREFIXES = [
  "node_modules/", "node_modules",
  "dist/", "dist",
  ".git/", ".git",
  ".local/", ".local",
  "public/downloads/", "public/downloads",
  "scripts/", "scripts",
  "zipFile.zip",
  "package (2).json",
];
const EXCLUDE_EXACT = new Set([
  ".replit", "replit.nix", "pnpm-workspace.yaml", "pnpm-lock.yaml",
]);

function shouldExclude(rel) {
  if (EXCLUDE_EXACT.has(rel)) return true;
  for (const p of EXCLUDE_PREFIXES) {
    if (rel === p || rel.startsWith(p)) return true;
  }
  return false;
}

// ─── Lê recursivamente um diretório ─────────────────────────────────────────
function readDirRecursive(dir, base = "") {
  const results = [];
  for (const entry of fs.readdirSync(dir)) {
    if (entry.startsWith(".") && entry !== ".github") continue;
    const rel = base ? `${base}/${entry}` : entry;
    if (shouldExclude(rel)) continue;
    const full = path.join(dir, entry);
    let stat;
    try { stat = fs.statSync(full); } catch { continue; }
    if (stat.isDirectory()) {
      results.push(...readDirRecursive(full, rel));
    } else {
      results.push(rel);
    }
  }
  return results;
}

// ─── package.json limpo (sem Replit, usa npm) ───────────────────────────────
const CLEAN_PKG = {
  name: APP_NAME,
  version: APP_VERSION,
  description: "Editor de código jurídico com IA — Progressive Web App",
  type: "module",
  scripts: {
    dev: "vite",
    build: "vite build",
    preview: "vite preview",
  },
  dependencies: {
    "@isomorphic-git/lightning-fs": "^4.6.2",
    "@monaco-editor/react": "^4.7.0",
    "@xterm/addon-fit": "^0.11.0",
    "@xterm/addon-web-links": "^0.12.0",
    "@xterm/xterm": "^6.0.0",
    "file-saver": "^2.0.5",
    "highlight.js": "^11.11.1",
    "jszip": "^3.10.1",
    "react-markdown": "^10.1.0",
    "rehype-highlight": "^7.0.2",
    "remark-gfm": "^4.0.1",
  },
  devDependencies: {
    "@tailwindcss/vite": "^4.0.0",
    "@tailwindcss/typography": "^0.5.15",
    "@types/file-saver": "^2.0.7",
    "@types/node": "^22.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.0.0",
    "class-variance-authority": "^0.7.0",
    "clsx": "^2.0.0",
    "lucide-react": "^0.400.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "tailwind-merge": "^2.0.0",
    "tailwindcss": "^4.0.0",
    "typescript": "^5.0.0",
    "vite": "^6.0.0",
  },
};

// ─── vite.config.ts limpo (sem plugins Replit) ──────────────────────────────
const CLEAN_VITE = `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
    dedupe: ["react", "react-dom"],
  },
  server: {
    port: 5173,
    host: "0.0.0.0",
    allowedHosts: true,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
`;

const GITIGNORE = `node_modules/
dist/
build/
.expo/
.expo-shared/
android/
ios/
*.local
.env
.DS_Store
*.log
`;

// ─── Adiciona todos os arquivos do workspace no ZIP ─────────────────────────
function addProjectFiles(zip, overrides = {}) {
  const SKIP = new Set([
    "package.json", "vite.config.ts", "vite.config.js",
    "pnpm-workspace.yaml", "pnpm-lock.yaml", ".replit", "replit.nix",
    "expo-env.d.ts", "app.json", "eas.json",
    ...Object.keys(overrides),
  ]);

  const files = readDirRecursive(ROOT);
  for (const rel of files) {
    if (SKIP.has(rel)) continue;
    try {
      const content = fs.readFileSync(path.join(ROOT, rel));
      zip.file(rel, content);
    } catch {
      // skip unreadable files
    }
  }

  zip.file(".gitignore", GITIGNORE);
  zip.file("package.json", JSON.stringify(CLEAN_PKG, null, 2));
  zip.file("vite.config.ts", CLEAN_VITE);

  for (const [rel, content] of Object.entries(overrides)) {
    zip.file(rel, typeof content === "string" ? content : JSON.stringify(content, null, 2));
  }
}

// ─── README base ────────────────────────────────────────────────────────────
function makeReadme(platform, steps) {
  return `# ${APP_DISPLAY} — ${platform}

## Instalação rápida
\`\`\`bash
npm install
\`\`\`

## Passos para ${platform}
${steps}

---
*Gerado pelo SK Editor — ${new Date().toLocaleDateString("pt-BR")}*
`;
}

// ─── Plataformas ─────────────────────────────────────────────────────────────

async function buildAll() {
  const platforms = [
    // ── 1. Versão Limpa ──────────────────────────────────────────────────────
    {
      name: "clean",
      label: "Versão Limpa",
      build: (zip) => {
        addProjectFiles(zip);
        zip.file("README.md", makeReadme("Standalone (Web)",
          `\`\`\`bash
npm install
npm run dev       # Desenvolvimento — http://localhost:5173
npm run build     # Build de produção — pasta dist/
npm run preview   # Preview do build
\`\`\`

### Publicar online (grátis)
**Netlify:** Arraste a pasta \`dist/\` para https://app.netlify.com/drop
**Vercel:** Execute \`npx vercel\`
**GitHub Pages:** Veja README-GITHUB-PAGES.md`
        ));
      },
    },

    // ── 2. Netlify ───────────────────────────────────────────────────────────
    {
      name: "netlify",
      label: "Netlify",
      build: (zip) => {
        addProjectFiles(zip, {
          "netlify.toml": `[build]
  command = "npm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "20"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
`,
        });
        zip.file("README.md", makeReadme("Netlify",
          `### Método 1 — Arrastar e soltar (mais fácil, sem conta)
1. \`npm run build\`
2. Acesse https://app.netlify.com/drop
3. Arraste a pasta \`dist/\`
4. ✅ URL pública gerada na hora!

### Método 2 — CLI
\`\`\`bash
npm install && npm run build
npx netlify-cli deploy --dir dist --prod
\`\`\`

### Método 3 — GitHub + deploy automático
1. Envie para um repositório GitHub
2. Acesse https://app.netlify.com → Import from Git
3. Build command: \`npm run build\` | Publish dir: \`dist\``
        ));
      },
    },

    // ── 3. Vercel ────────────────────────────────────────────────────────────
    {
      name: "vercel",
      label: "Vercel",
      build: (zip) => {
        addProjectFiles(zip, {
          "vercel.json": {
            buildCommand: "npm run build",
            outputDirectory: "dist",
            framework: "vite",
            rewrites: [{ source: "/(.*)", destination: "/index.html" }],
          },
          ".vercelignore": "node_modules\n.env\n*.log\n",
        });
        zip.file("README.md", makeReadme("Vercel",
          `### Método 1 — CLI (mais rápido)
\`\`\`bash
npm install && npm run build
npx vercel
# Framework → Vite (detectado automaticamente)
\`\`\`

### Método 2 — Drag-and-drop
1. \`npm run build\`
2. Acesse https://vercel.com/new
3. Arraste a pasta \`dist/\`

### Método 3 — GitHub + deploy automático
1. Envie para um repositório GitHub
2. Acesse https://vercel.com/new → Import`
        ));
      },
    },

    // ── 4. GitHub Pages ──────────────────────────────────────────────────────
    {
      name: "github-pages",
      label: "GitHub Pages",
      build: (zip) => {
        addProjectFiles(zip, {
          "vite.config.ts": `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig({
  // IMPORTANTE: troque "NOME-DO-REPO" pelo nome do seu repositório GitHub
  base: "/NOME-DO-REPO/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
    dedupe: ["react", "react-dom"],
  },
  build: { outDir: "dist", emptyOutDir: true },
});
`,
          ".github/workflows/deploy.yml": `name: Deploy no GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - uses: actions/deploy-pages@v4
        id: deployment
`,
        });
        zip.file("README.md", makeReadme("GitHub Pages",
          `1. **Edite \`vite.config.ts\`**: Substitua \`NOME-DO-REPO\` pelo nome do seu repositório
2. Envie para o GitHub:
\`\`\`bash
git init && git add .
git commit -m "inicial"
git remote add origin https://github.com/SEU-USUARIO/NOME-DO-REPO.git
git push -u origin main
\`\`\`
3. No GitHub: Settings → Pages → Source: **GitHub Actions**
4. ✅ Deploy automático a cada push!
5. URL: \`https://SEU-USUARIO.github.io/NOME-DO-REPO/\``
        ));
      },
    },

    // ── 5. PWA ───────────────────────────────────────────────────────────────
    {
      name: "pwa",
      label: "PWA",
      build: (zip) => {
        addProjectFiles(zip);
        zip.file("README.md", makeReadme("PWA (Instalável no Celular)",
          `### Requisito: site publicado com HTTPS
Use Netlify ou Vercel (veja ZIPs correspondentes).

### Como instalar no celular
1. Acesse o site pelo Chrome/Edge no celular
2. Menu (⋮) → "Adicionar à tela inicial" ou "Instalar app"
3. ✅ App instalado sem APK, sem loja!

### Publicar rapidamente
\`\`\`bash
npm run build
npx netlify-cli deploy --dir dist --prod
\`\`\`

> O arquivo \`public/sw.js\` e \`public/manifest.json\` já estão configurados.`
        ));
      },
    },

    // ── 6. EAS (Expo) ────────────────────────────────────────────────────────
    {
      name: "eas",
      label: "EAS",
      build: (zip) => {
        addProjectFiles(zip, {
          "app.json": JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf-8")),
          "eas.json": JSON.parse(fs.readFileSync(path.join(ROOT, "eas.json"), "utf-8")),
        });
        zip.file("README.md", makeReadme("EAS (Expo Application Services)",
          `### Pré-requisitos
- Conta gratuita em https://expo.dev
- Node.js 20+

### Passos
\`\`\`bash
npm install -g @expo/eas-cli
npm install

# Login na sua conta Expo
expo login
eas login

# Build APK de teste (sem conta da loja)
eas build --platform android --profile preview
\`\`\`

### Baixar o APK
Após o build (~10 min), acesse https://expo.dev e baixe o APK.

### Profiles disponíveis no eas.json
- \`preview\` — APK para testes (recomendado)
- \`development\` — APK com DevClient
- \`production\` — AAB para Google Play

> O \`projectId\` no app.json já está configurado: \`${JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf-8")).expo.extra.eas.projectId}\``
        ));
      },
    },

    // ── 7. Capacitor ─────────────────────────────────────────────────────────
    {
      name: "capacitor",
      label: "Capacitor",
      build: (zip) => {
        const capPkg = {
          ...CLEAN_PKG,
          dependencies: {
            ...CLEAN_PKG.dependencies,
            "@capacitor/core": "^7.0.0",
            "@capacitor/android": "^7.0.0",
          },
          devDependencies: {
            ...CLEAN_PKG.devDependencies,
            "@capacitor/cli": "^7.0.0",
          },
          scripts: {
            ...CLEAN_PKG.scripts,
            "cap:sync": "npx cap sync",
            "cap:open": "npx cap open android",
            "build:apk": "npm run build && npx cap sync",
          },
        };
        addProjectFiles(zip, {
          "package.json": capPkg,
          "capacitor.config.ts": `import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "${APP_BUNDLE}",
  appName: "${APP_DISPLAY}",
  webDir: "dist",
  server: {
    androidScheme: "https",
    cleartext: true,
  },
  android: {
    buildOptions: {
      keystorePath: undefined,
      keystoreAlias: undefined,
    },
  },
};

export default config;
`,
        });
        zip.file("README.md", makeReadme("Capacitor (APK Android)",
          `### Pré-requisitos
- Node.js 20+
- Android Studio (https://developer.android.com/studio)
- Java 17+

### Passos
\`\`\`bash
npm install
npm run build

# Inicializar Capacitor (só na primeira vez)
npx cap init "${APP_DISPLAY}" "${APP_BUNDLE}" --web-dir dist
npx cap add android

# Sincronizar e abrir no Android Studio
npx cap sync
npx cap open android
\`\`\`

### No Android Studio
**Build → Generate Signed App Bundle / APK → APK**

### Build linha de comando (sem Android Studio)
\`\`\`bash
npx cap sync
cd android
./gradlew assembleDebug
# APK em: android/app/build/outputs/apk/debug/app-debug.apk
\`\`\``
        ));
      },
    },

    // ── 8. Electron ──────────────────────────────────────────────────────────
    {
      name: "electron",
      label: "Electron",
      build: (zip) => {
        const elPkg = {
          ...CLEAN_PKG,
          main: "electron/main.js",
          devDependencies: {
            ...CLEAN_PKG.devDependencies,
            electron: "^35.0.0",
            "electron-builder": "^25.0.0",
            concurrently: "^9.0.0",
            "wait-on": "^8.0.0",
          },
          scripts: {
            ...CLEAN_PKG.scripts,
            "electron:dev": "concurrently \"npm run dev\" \"wait-on http://localhost:5173 && electron .\"",
            "electron:build": "npm run build && electron-builder",
          },
          build: {
            appId: APP_BUNDLE,
            productName: APP_DISPLAY,
            directories: { buildResources: "public", output: "dist-electron" },
            files: ["dist/**/*", "electron/**/*"],
            win: { target: [{ target: "nsis", arch: ["x64"] }] },
            mac: { target: [{ target: "dmg", arch: ["x64", "arm64"] }] },
            linux: { target: [{ target: "AppImage", arch: ["x64"] }] },
          },
        };
        addProjectFiles(zip, { "package.json": elPkg });
        zip.file("electron/main.js", `const { app, BrowserWindow } = require("electron");
const path = require("path");

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    icon: path.join(__dirname, "../public/icon-512.png"),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    autoHideMenuBar: true,
  });

  const isDev = process.env.NODE_ENV !== "production" || !app.isPackaged;
  if (isDev) {
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  mainWindow.on("closed", () => { mainWindow = null; });
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("activate", () => { if (!mainWindow) createWindow(); });
`);
        zip.file("README.md", makeReadme("Electron (Executável Desktop)",
          `### Pré-requisitos: Node.js 20+

### Desenvolver
\`\`\`bash
npm install
npm run electron:dev
\`\`\`

### Gerar executável
\`\`\`bash
npm install
npm run electron:build
\`\`\`

### Saída em \`dist-electron/\`
- **Windows:** \`.exe\` (instalador NSIS)
- **macOS:** \`.dmg\`
- **Linux:** \`.AppImage\``
        ));
      },
    },
  ];

  console.log(`\n🏗️  Gerando ZIPs do SK Editor em public/downloads/\n`);

  for (const platform of platforms) {
    const zip = new JSZip();
    try {
      platform.build(zip);
      const blob = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });
      const filename = `${APP_NAME}-${platform.name}.zip`;
      fs.writeFileSync(path.join(OUT, filename), blob);
      const kb = Math.round(blob.length / 1024);
      console.log(`  ✅ ${filename} — ${kb} KB`);
    } catch (err) {
      console.error(`  ❌ ${platform.name}: ${err.message}`);
    }
  }

  // ── Index JSON com metadados dos ZIPs ──────────────────────────────────────
  const index = platforms.map(p => {
    const filename = `${APP_NAME}-${p.name}.zip`;
    const filePath = path.join(OUT, filename);
    const size = fs.existsSync(filePath) ? fs.statSync(filePath).size : 0;
    return { name: p.name, label: p.label, filename, size, generated: new Date().toISOString() };
  });
  fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(index, null, 2));

  console.log(`\n🎉 Concluído! ZIPs em public/downloads/\n`);
}

buildAll().catch(console.error);
