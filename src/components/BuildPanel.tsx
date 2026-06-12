import { useState, useCallback } from "react";
import {
  Package, Smartphone, Globe, Zap, GitBranch, X,
  ChevronDown, ChevronRight, Copy, Check, Download,
  Settings2, Key, RefreshCw, FileCode2, AlertCircle,
  ExternalLink, Play,
} from "lucide-react";

interface BuildPanelProps {
  vfs: { listFiles: () => string[]; readFile: (p: string) => string | null; writeFile: (p: string, c: string) => void };
  projectName: string;
  onClose: () => void;
  onRunCommand?: (cmd: string) => void;
}

type BuildTarget = "eas" | "capacitor" | "githubpages" | "electron" | "pwa" | "git";

interface Section {
  id: BuildTarget;
  label: string;
  icon: string;
  color: string;
  desc: string;
}

const SECTIONS: Section[] = [
  { id: "eas",         label: "APK via EAS (Expo)",       icon: "📱", color: "bg-blue-900/30 border-blue-500/40 text-blue-300",    desc: "Build APK/AAB pelo serviço EAS da Expo" },
  { id: "capacitor",   label: "APK via Capacitor",         icon: "⚡", color: "bg-cyan-900/30 border-cyan-500/40 text-cyan-300",    desc: "Empacota o projeto web como APK Android" },
  { id: "githubpages", label: "GitHub Pages",              icon: "🌐", color: "bg-green-900/30 border-green-500/40 text-green-300", desc: "Publica o projeto no GitHub Pages gratuitamente" },
  { id: "electron",    label: "Executável (Electron)",     icon: "🖥", color: "bg-purple-900/30 border-purple-500/40 text-purple-300", desc: "Gera executável Desktop (Windows/Mac/Linux)" },
  { id: "pwa",         label: "PWA (Instalável no Cel.)",  icon: "📲", color: "bg-orange-900/30 border-orange-500/40 text-orange-300", desc: "Adiciona suporte a instalação como app no celular" },
  { id: "git",         label: "Deploy via Git",            icon: "🚀", color: "bg-pink-900/30 border-pink-500/40 text-pink-300",    desc: "Configura e publica via repositório Git" },
];

function CodeBlock({ code, onCopy }: { code: string; onCopy?: () => void }) {
  const [copied, setCopied] = useState(false);
  const doCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    onCopy?.();
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="relative bg-[#0d1117] border border-gray-800/60 rounded-xl overflow-hidden my-2">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#161b22] border-b border-gray-800/40">
        <span className="text-[10px] text-gray-600 font-mono">terminal</span>
        <button onClick={doCopy} className="flex items-center gap-1 text-[10px] text-gray-600 hover:text-gray-300 transition-colors">
          {copied ? <><Check size={10} className="text-green-400" /> Copiado</> : <><Copy size={10} /> Copiar</>}
        </button>
      </div>
      <pre className="px-3 py-2.5 text-[11px] font-mono text-gray-300 whitespace-pre-wrap break-all">{code}</pre>
    </div>
  );
}

export default function BuildPanel({ vfs, projectName, onClose, onRunCommand }: BuildPanelProps) {
  const [expanded, setExpanded] = useState<BuildTarget | null>(null);
  const [easToken, setEasToken] = useState(() => localStorage.getItem("sk-eas-token") || "");
  const [githubUser, setGithubUser] = useState(() => localStorage.getItem("sk-gh-user") || "");
  const [githubRepo, setGithubRepo] = useState(() => localStorage.getItem("sk-gh-repo") || projectName.toLowerCase().replace(/\s+/g, "-"));
  const [githubToken, setGithubToken] = useState(() => localStorage.getItem("sk-gh-token") || "");
  const [generated, setGenerated] = useState<string | null>(null);

  const toggle = (id: BuildTarget) => setExpanded(e => e === id ? null : id);

  const files = vfs.listFiles();
  const hasPkg = files.some(f => f === "package.json");
  const hasAppJson = files.some(f => f === "app.json");
  const hasEasJson = files.some(f => f === "eas.json");
  const hasIndexHtml = files.some(f => f === "index.html" || f.endsWith("/index.html"));

  const saveToken = useCallback(() => {
    localStorage.setItem("sk-eas-token", easToken);
    localStorage.setItem("sk-gh-user", githubUser);
    localStorage.setItem("sk-gh-repo", githubRepo);
    localStorage.setItem("sk-gh-token", githubToken);
  }, [easToken, githubUser, githubRepo, githubToken]);

  const generateEASFiles = useCallback(() => {
    if (!hasAppJson) {
      const appJson = JSON.stringify({
        expo: {
          name: projectName,
          slug: projectName.toLowerCase().replace(/\s+/g, "-"),
          version: "1.0.0",
          orientation: "portrait",
          icon: "./assets/icon.png",
          splash: { image: "./assets/splash.png", resizeMode: "contain", backgroundColor: "#141c0d" },
          android: { adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: "#141c0d" }, package: "com.skapp." + projectName.toLowerCase().replace(/[^a-z0-9]/g, "") },
          plugins: ["expo-router"],
        }
      }, null, 2);
      vfs.writeFile("app.json", appJson);
    }

    if (!hasEasJson) {
      const easJson = JSON.stringify({
        cli: { version: ">= 3.0.0" },
        build: {
          development: { developmentClient: true, distribution: "internal" },
          preview: { distribution: "internal", android: { buildType: "apk" } },
          production: { android: { buildType: "app-bundle" } }
        },
        submit: { production: {} }
      }, null, 2);
      vfs.writeFile("eas.json", easJson);
    }

    if (easToken) {
      localStorage.setItem("sk-eas-token", easToken);
    }

    setGenerated("eas");
  }, [vfs, projectName, hasAppJson, hasEasJson, easToken]);

  const generatePWAFiles = useCallback(() => {
    const manifest = JSON.stringify({
      name: projectName,
      short_name: projectName.slice(0, 12),
      description: `${projectName} — PWA`,
      start_url: "/",
      display: "standalone",
      background_color: "#141c0d",
      theme_color: "#1c2714",
      orientation: "portrait-primary",
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }
      ],
      categories: ["productivity", "utilities"],
      lang: "pt-BR",
    }, null, 2);
    vfs.writeFile("manifest.json", manifest);

    const sw = `const CACHE = 'sk-cache-v1';
const ASSETS = ['/', '/index.html', '/manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(cached => cached || fetch(e.request).then(res => {
    const clone = res.clone();
    caches.open(CACHE).then(c => c.put(e.request, clone));
    return res;
  })));
});`;
    vfs.writeFile("public/sw.js", sw);

    let html = vfs.readFile("index.html") || "";
    if (html && !html.includes("manifest.json")) {
      html = html.replace("</head>", `  <link rel="manifest" href="/manifest.json">\n  <meta name="theme-color" content="#1c2714">\n  <script>if('serviceWorker' in navigator){navigator.serviceWorker.register('/sw.js');}<\/script>\n</head>`);
      vfs.writeFile("index.html", html);
    }

    setGenerated("pwa");
  }, [vfs, projectName]);

  const generateGitHubPagesFiles = useCallback(() => {
    const workflow = `name: Deploy to GitHub Pages

on:
  push:
    branches: [ main, master ]

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: "pages"
  cancel-in-progress: false

jobs:
  deploy:
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'
      - run: npm ci
      - run: npm run build
        env:
          NODE_ENV: production
      - uses: actions/configure-pages@v4
      - uses: actions/upload-pages-artifact@v3
        with:
          path: './dist'
      - uses: actions/deploy-pages@v4
        id: deployment
`;
    vfs.writeFile(".github/workflows/deploy.yml", workflow);

    const gitignore = vfs.readFile(".gitignore") || "";
    if (!gitignore.includes("node_modules")) {
      vfs.writeFile(".gitignore", gitignore + "\nnode_modules/\ndist/\n.env\n.env.local\n");
    }

    setGenerated("githubpages");
  }, [vfs]);

  const generateElectronFiles = useCallback(() => {
    const main = `const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
const isDev = process.env.NODE_ENV !== 'production';

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    icon: path.join(__dirname, 'assets/icon.png'),
    title: '${projectName}',
    backgroundColor: '#141c0d',
  });

  if (isDev) {
    win.loadURL('http://localhost:5173');
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, 'dist/index.html'));
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
`;
    vfs.writeFile("electron/main.js", main);

    const preload = `const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
});`;
    vfs.writeFile("electron/preload.js", preload);

    const pkg = vfs.readFile("package.json");
    if (pkg) {
      try {
        const p = JSON.parse(pkg);
        p.main = p.main || "electron/main.js";
        p.scripts = p.scripts || {};
        p.scripts["electron"] = "electron .";
        p.scripts["electron:dev"] = "concurrently \"npm run dev\" \"electron .\"";
        p.scripts["electron:build"] = "npm run build && electron-builder";
        p.devDependencies = p.devDependencies || {};
        p.devDependencies["electron"] = "^28.0.0";
        p.devDependencies["electron-builder"] = "^24.0.0";
        p.devDependencies["concurrently"] = "^8.0.0";
        p.build = {
          appId: `com.skapp.${projectName.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
          productName: projectName,
          directories: { output: "release" },
          files: ["dist/**", "electron/**"],
          win: { target: "nsis", icon: "assets/icon.png" },
          mac: { target: "dmg", icon: "assets/icon.icns" },
          linux: { target: "AppImage", icon: "assets/icon.png" },
        };
        vfs.writeFile("package.json", JSON.stringify(p, null, 2));
      } catch {}
    }

    setGenerated("electron");
  }, [vfs, projectName]);

  const generateCapacitorFiles = useCallback(() => {
    const capConfig = `import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.skapp.${projectName.toLowerCase().replace(/[^a-z0-9]/g, "")}',
  appName: '${projectName}',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    buildOptions: {
      keystorePath: undefined,
      keystoreAlias: undefined,
    },
  },
};

export default config;
`;
    vfs.writeFile("capacitor.config.ts", capConfig);
    setGenerated("capacitor");
  }, [vfs, projectName]);

  const renderContent = (id: BuildTarget) => {
    const appSlug = projectName.toLowerCase().replace(/[^a-z0-9-]/g, "-");

    if (id === "eas") return (
      <div className="space-y-3 px-3 pb-3">
        <p className="text-[12px] text-gray-400">Gera um APK Android real usando o serviço EAS da Expo. Requer conta gratuita em <a href="https://expo.dev" target="_blank" rel="noreferrer" className="text-blue-400 underline">expo.dev</a>.</p>

        <div>
          <label className="text-[11px] text-gray-500 font-bold block mb-1">Token EAS (expo.dev → Account → Access Tokens)</label>
          <div className="flex gap-2">
            <input
              type="password"
              value={easToken}
              onChange={e => setEasToken(e.target.value)}
              placeholder="expo_...seu_token_aqui..."
              className="flex-1 px-3 py-2 bg-[#0e1a0a] border border-gray-700/50 rounded-xl text-[12px] font-mono text-gray-300 placeholder-gray-700 outline-none focus:border-blue-500/60"
            />
            <button onClick={saveToken} className="px-3 py-2 bg-blue-600/20 border border-blue-500/40 rounded-xl text-[11px] text-blue-300 font-bold">
              Salvar
            </button>
          </div>
        </div>

        <button
          onClick={generateEASFiles}
          className="w-full py-2.5 bg-blue-600/20 border border-blue-500/40 rounded-xl text-[13px] text-blue-300 font-bold hover:bg-blue-600/30 transition-all"
        >
          📁 Gerar app.json + eas.json automaticamente
        </button>

        {generated === "eas" && (
          <div className="p-2.5 bg-green-950/20 border border-green-700/40 rounded-xl">
            <p className="text-[11px] text-green-400 font-bold">✅ Arquivos gerados: app.json e eas.json</p>
          </div>
        )}

        <div className="text-[11px] text-gray-500 space-y-1">
          <p className="font-bold text-gray-400">Passo a passo (execute no terminal):</p>
        </div>
        <CodeBlock code={`# 1. Instalar EAS CLI
npm install -g eas-cli

# 2. Fazer login com seu token
export EXPO_TOKEN="${easToken || "seu_token_aqui"}"
eas login

# 3. Inicializar o projeto
eas build:configure

# 4. Build APK de preview (mais rápido)
eas build --platform android --profile preview

# 5. Download do APK ao terminar
# (link será exibido no terminal)`}
        />
        <p className="text-[10px] text-gray-600">💡 Build na nuvem — sem precisar instalar Android Studio. Leva ~10 minutos.</p>
      </div>
    );

    if (id === "capacitor") return (
      <div className="space-y-3 px-3 pb-3">
        <p className="text-[12px] text-gray-400">Empacota qualquer projeto web (React, Vue, HTML) como APK Android usando o Capacitor.</p>

        <button
          onClick={generateCapacitorFiles}
          className="w-full py-2.5 bg-cyan-600/20 border border-cyan-500/40 rounded-xl text-[13px] text-cyan-300 font-bold hover:bg-cyan-600/30"
        >
          📁 Gerar capacitor.config.ts
        </button>

        {generated === "capacitor" && (
          <div className="p-2.5 bg-green-950/20 border border-green-700/40 rounded-xl">
            <p className="text-[11px] text-green-400 font-bold">✅ capacitor.config.ts gerado</p>
          </div>
        )}

        <CodeBlock code={`# 1. Instalar Capacitor
npm install @capacitor/core @capacitor/cli @capacitor/android

# 2. Build do projeto web
npm run build

# 3. Inicializar Capacitor
npx cap init "${projectName}" "com.skapp.${appSlug}"

# 4. Adicionar plataforma Android
npx cap add android

# 5. Sincronizar arquivos
npx cap sync android

# 6. Abrir no Android Studio
npx cap open android
# → No Android Studio: Build → Build APK`}
        />
        <p className="text-[10px] text-gray-600">💡 Requer Android Studio instalado no computador.</p>
      </div>
    );

    if (id === "githubpages") return (
      <div className="space-y-3 px-3 pb-3">
        <p className="text-[12px] text-gray-400">Publica automaticamente no GitHub Pages via GitHub Actions a cada push na branch main.</p>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-gray-500 font-bold block mb-1">Usuário GitHub</label>
            <input value={githubUser} onChange={e => setGithubUser(e.target.value)} onBlur={saveToken} placeholder="seu-usuario" className="w-full px-3 py-2 bg-[#0e1a0a] border border-gray-700/50 rounded-xl text-[12px] font-mono text-gray-300 placeholder-gray-700 outline-none focus:border-green-500/60" />
          </div>
          <div>
            <label className="text-[11px] text-gray-500 font-bold block mb-1">Nome do Repositório</label>
            <input value={githubRepo} onChange={e => setGithubRepo(e.target.value)} onBlur={saveToken} placeholder={appSlug} className="w-full px-3 py-2 bg-[#0e1a0a] border border-gray-700/50 rounded-xl text-[12px] font-mono text-gray-300 placeholder-gray-700 outline-none focus:border-green-500/60" />
          </div>
        </div>

        <button
          onClick={generateGitHubPagesFiles}
          className="w-full py-2.5 bg-green-600/20 border border-green-500/40 rounded-xl text-[13px] text-green-300 font-bold hover:bg-green-600/30"
        >
          📁 Gerar .github/workflows/deploy.yml + .gitignore
        </button>

        {generated === "githubpages" && (
          <div className="p-2.5 bg-green-950/20 border border-green-700/40 rounded-xl">
            <p className="text-[11px] text-green-400 font-bold">✅ Arquivos de deploy gerados</p>
            <p className="text-[10px] text-gray-500 mt-0.5">Faça push para o GitHub e ative GitHub Pages nas configurações do repositório.</p>
          </div>
        )}

        <CodeBlock code={`# 1. Inicializar Git (se ainda não tiver)
git init
git add .
git commit -m "Initial commit"

# 2. Criar repositório no GitHub e conectar
git remote add origin https://github.com/${githubUser || "SEU-USUARIO"}/${githubRepo || appSlug}.git
git branch -M main

# 3. Enviar código
git push -u origin main

# 4. Ativar GitHub Pages
# Vá em: Repositório → Settings → Pages
# Source: GitHub Actions`}
        />
        <p className="text-[10px] text-gray-600">🌐 Site ficará em: https://{githubUser || "usuario"}.github.io/{githubRepo || appSlug}/</p>
      </div>
    );

    if (id === "electron") return (
      <div className="space-y-3 px-3 pb-3">
        <p className="text-[12px] text-gray-400">Gera um executável desktop (.exe, .dmg, .AppImage) que abre seu projeto como um app nativo.</p>

        <button
          onClick={generateElectronFiles}
          className="w-full py-2.5 bg-purple-600/20 border border-purple-500/40 rounded-xl text-[13px] text-purple-300 font-bold hover:bg-purple-600/30"
        >
          📁 Gerar electron/main.js + electron/preload.js + config no package.json
        </button>

        {generated === "electron" && (
          <div className="p-2.5 bg-green-950/20 border border-green-700/40 rounded-xl">
            <p className="text-[11px] text-green-400 font-bold">✅ Arquivos Electron gerados</p>
          </div>
        )}

        <CodeBlock code={`# 1. Instalar dependências
npm install

# 2. Testar em modo desenvolvimento
npm run electron:dev

# 3. Gerar executável de distribuição
npm run electron:build
# → Arquivos em: release/`}
        />
        <p className="text-[10px] text-gray-600">💡 O build gera: .exe (Windows), .dmg (macOS), .AppImage (Linux)</p>
      </div>
    );

    if (id === "pwa") return (
      <div className="space-y-3 px-3 pb-3">
        <p className="text-[12px] text-gray-400">Transforma seu site em um app instalável no celular (Android/iOS) sem precisar de loja de aplicativos.</p>

        <button
          onClick={generatePWAFiles}
          className="w-full py-2.5 bg-orange-600/20 border border-orange-500/40 rounded-xl text-[13px] text-orange-300 font-bold hover:bg-orange-600/30"
        >
          📁 Gerar manifest.json + Service Worker (public/sw.js)
        </button>

        {generated === "pwa" && (
          <div className="p-2.5 bg-green-950/20 border border-green-700/40 rounded-xl">
            <p className="text-[11px] text-green-400 font-bold">✅ Arquivos PWA gerados e index.html atualizado</p>
            <p className="text-[10px] text-gray-500 mt-0.5">Adicione ícones em /icons/icon-192.png e icon-512.png</p>
          </div>
        )}

        <div className="p-3 bg-[#0e1a0a] border border-gray-700/30 rounded-xl space-y-1.5">
          <p className="text-[11px] text-gray-400 font-bold">Requisitos para instalação PWA:</p>
          <ul className="text-[10px] text-gray-600 space-y-1 list-disc list-inside">
            <li>Site servido em HTTPS</li>
            <li>manifest.json com ícones 192x192 e 512x512</li>
            <li>Service Worker registrado</li>
            <li>No Android: botão "Adicionar à tela inicial" aparece automaticamente</li>
          </ul>
        </div>
      </div>
    );

    if (id === "git") return (
      <div className="space-y-3 px-3 pb-3">
        <p className="text-[12px] text-gray-400">Configura e publica o projeto no Git (GitHub, GitLab, Bitbucket) com os arquivos necessários.</p>

        <div>
          <label className="text-[11px] text-gray-500 font-bold block mb-1">Token GitHub (para push automático)</label>
          <input
            type="password"
            value={githubToken}
            onChange={e => setGithubToken(e.target.value)}
            onBlur={saveToken}
            placeholder="ghp_...seu_token_aqui..."
            className="w-full px-3 py-2 bg-[#0e1a0a] border border-gray-700/50 rounded-xl text-[12px] font-mono text-gray-300 placeholder-gray-700 outline-none focus:border-pink-500/60"
          />
        </div>

        <button
          onClick={() => {
            const gitignore = vfs.readFile(".gitignore") || "";
            if (!gitignore.includes("node_modules")) {
              vfs.writeFile(".gitignore", `node_modules/\ndist/\nbuild/\n.env\n.env.local\n.DS_Store\n*.log\n`);
            }
            if (!vfs.readFile("README.md")) {
              vfs.writeFile("README.md", `# ${projectName}\n\nProjeto criado com SK Code Editor.\n\n## Como rodar\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`);
            }
            setGenerated("git");
          }}
          className="w-full py-2.5 bg-pink-600/20 border border-pink-500/40 rounded-xl text-[13px] text-pink-300 font-bold hover:bg-pink-600/30"
        >
          📁 Gerar .gitignore + README.md
        </button>

        {generated === "git" && (
          <div className="p-2.5 bg-green-950/20 border border-green-700/40 rounded-xl">
            <p className="text-[11px] text-green-400 font-bold">✅ .gitignore e README.md gerados</p>
          </div>
        )}

        <CodeBlock code={`# Setup inicial
git init
git add .
git commit -m "feat: projeto inicial"

# Conectar ao GitHub
git remote add origin https://${githubToken ? githubToken + "@" : ""}github.com/${githubUser || "SEU-USUARIO"}/${githubRepo || appSlug}.git
git branch -M main
git push -u origin main

# Para commits futuros
git add .
git commit -m "update: descrição das mudanças"
git push`}
        />
      </div>
    );

    return null;
  };

  return (
    <div className="h-full flex flex-col bg-[#141c0d] text-gray-200">
      <div className="flex items-center gap-2 px-4 py-3 bg-[#1c2714] border-b border-gray-700/40 shrink-0">
        <Package size={16} className="text-orange-400" />
        <span className="text-sm font-bold flex-1">Painel de Build & Deploy</span>
        <span className="text-[10px] text-gray-600">{projectName}</span>
        <button onClick={onClose} className="p-1 rounded hover:bg-white/10 text-gray-500">
          <X size={15} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {/* Status */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          <div className={`px-2 py-1.5 rounded-lg text-center border text-[10px] font-bold ${hasPkg ? "bg-green-900/20 border-green-700/30 text-green-400" : "bg-gray-900/20 border-gray-700/30 text-gray-600"}`}>
            {hasPkg ? "✅" : "❌"} package.json
          </div>
          <div className={`px-2 py-1.5 rounded-lg text-center border text-[10px] font-bold ${hasAppJson ? "bg-green-900/20 border-green-700/30 text-green-400" : "bg-gray-900/20 border-gray-700/30 text-gray-600"}`}>
            {hasAppJson ? "✅" : "—"} app.json
          </div>
          <div className={`px-2 py-1.5 rounded-lg text-center border text-[10px] font-bold ${hasIndexHtml ? "bg-green-900/20 border-green-700/30 text-green-400" : "bg-gray-900/20 border-gray-700/30 text-gray-600"}`}>
            {hasIndexHtml ? "✅" : "—"} index.html
          </div>
        </div>

        {SECTIONS.map((s) => (
          <div key={s.id} className="border border-gray-700/40 rounded-xl overflow-hidden">
            <button
              onClick={() => toggle(s.id)}
              className={`w-full flex items-center gap-3 px-3 py-3 transition-all hover:bg-white/5 ${expanded === s.id ? "bg-white/5" : ""}`}
            >
              <span className="text-lg shrink-0">{s.icon}</span>
              <div className="flex-1 text-left">
                <p className="text-[13px] font-bold text-gray-200">{s.label}</p>
                <p className="text-[10px] text-gray-500">{s.desc}</p>
              </div>
              {expanded === s.id ? <ChevronDown size={14} className="text-gray-500 shrink-0" /> : <ChevronRight size={14} className="text-gray-600 shrink-0" />}
            </button>
            {expanded === s.id && (
              <div className="border-t border-gray-700/30">
                {renderContent(s.id)}
              </div>
            )}
          </div>
        ))}

        <div className="p-3 bg-[#0e1a0a] border border-gray-700/30 rounded-xl">
          <p className="text-[11px] text-gray-500">💡 <b className="text-gray-400">Dica:</b> Para executar os comandos, use o painel Terminal abaixo (ícone ⬛) ou via Termux no Android.</p>
        </div>
      </div>
    </div>
  );
}
