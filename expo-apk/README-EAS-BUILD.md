# Maikon Jurídico Pro — APK via EAS

## O que é este projeto?
Um wrapper Expo mínimo que carrega o SK Editor em uma WebView.
O APK gerado é um app Android nativo que abre o editor.

## Pré-requisitos (no seu computador)
- Node.js 20+ instalado
- Conta no expo.dev (já tem: maikon1)
- Token EAS salvo como variável `EXPO_TOKEN`

## Passos para gerar o APK

### 1. Instalar dependências
```bash
npm install
```

### 2. Login no EAS (se ainda não fez)
```bash
npx eas-cli whoami
# Se mostrar "maikon1", está autenticado. Se não:
export EXPO_TOKEN=SEU_TOKEN_AQUI
```

### 3. Disparar o build APK
```bash
npx eas-cli build --platform android --profile preview
```

Aguarde ~8–15 minutos. O link do APK aparece no terminal e no painel:
🔗 https://expo.dev/accounts/maikon1/projects/maikon-juridico-pro

### 4. Baixar o APK
O download aparece no site do Expo ou pelo terminal no final do build.
Instale no celular ativando "Fontes desconhecidas" nas configurações.

---

## Configurações do projeto
- **App ID:** `cc8c6104-6ffc-4a73-9b15-988641ee399e`  
- **Conta EAS:** `maikon1`  
- **Package Android:** `com.maikons.juridicopro`  
- **Perfil de build:** `preview` (APK direto, sem Play Store)  
- **URL carregada:** WebView apontando para o SK Editor no Replit

---

## Para builds futuros (quando o app melhorar)
1. Atualize a URL em `App.js` se o domínio mudar
2. Incremente `versionCode` em `app.json`
3. Rode `npx eas-cli build --platform android --profile preview` novamente
