#!/bin/bash

# Roda sempre a partir do diretório do próprio script, para que os caminhos
# relativos (backend/, frontend/) funcionem independentemente de onde foi chamado.
cd "$(dirname "$0")" || exit 1

echo "=================================================="
echo "🚀 Iniciando CodeLab Explorer..."
echo "=================================================="

# Variáveis para armazenar os PIDs (Process IDs)
BACKEND_PID=""
FRONTEND_PID=""

# Função para encerrar os servidores graciosamente quando o usuário pressionar Ctrl+C
cleanup() {
    echo ""
    echo "🛑 Encerrando servidores..."
    if [ -n "$BACKEND_PID" ]; then
        kill $BACKEND_PID
    fi
    if [ -n "$FRONTEND_PID" ]; then
        kill $FRONTEND_PID
    fi
    echo "👋 Adeus!"
    exit 0
}

# Captura os sinais de interrupção (Ctrl+C)
trap cleanup INT TERM

# Resolve um binário Node.js utilizável. Prefere o que estiver no PATH; se não
# houver (script roda em shell não-interativo, sem nvm/fnm), tenta locais conhecidos
# — inclusive o Node embutido no RStudio — para funcionar sem instalação global.
NODE_BIN="$(command -v node || true)"
if [ -z "$NODE_BIN" ]; then
    for candidate in \
        /usr/local/bin/node \
        /usr/bin/node \
        /usr/lib/rstudio/resources/app/bin/node/bin/node; do
        if [ -x "$candidate" ]; then NODE_BIN="$candidate"; break; fi
    done
fi
if [ -z "$NODE_BIN" ]; then
    echo "❌ Node.js não encontrado no PATH. Instale o Node (ex.: 'sudo apt install nodejs npm') e tente novamente."
    exit 1
fi
echo "🟢 Usando Node: $NODE_BIN ($("$NODE_BIN" --version))"

# 1. Iniciar o Backend
echo "📦 Verificando backend..."
cd backend || { echo "❌ Pasta backend/ não encontrada."; exit 1; }
# Instala dependências se a pasta node_modules não existir
if [ ! -d "node_modules" ]; then
    if command -v npm >/dev/null 2>&1; then
        echo "📥 Instalando dependências do Node.js..."
        npm install
    else
        echo "❌ Dependências ausentes (backend/node_modules) e 'npm' não está disponível."
        echo "   Instale o npm e rode 'npm install' dentro de backend/."
        exit 1
    fi
fi

echo "🟢 Iniciando servidor backend na porta 3001..."
"$NODE_BIN" src/server.js &
BACKEND_PID=$!

cd ..

# 2. Iniciar o Frontend
# Servidor HTTP simples em Python3 com headers no-cache (evita cache durante o desenvolvimento).
echo "🟢 Iniciando servidor frontend na porta 3000..."
(cd frontend && exec python3 -c "
import http.server, socketserver
class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()
socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('127.0.0.1', 3000), NoCacheHandler) as httpd:
    httpd.serve_forever()
" > /dev/null 2>&1) &
FRONTEND_PID=$!

echo ""
echo "=================================================="
echo "✅ Tudo pronto! Acesse no seu navegador:"
echo ""
echo "🌐 Frontend (Interface): http://localhost:3000"
echo "⚙️  Backend (API):       http://localhost:3001"
echo "=================================================="
echo "Pressione Ctrl+C para encerrar ambos os servidores."
echo "Logs do servidor backend:"
echo "--------------------------------------------------"

# Mantém o script rodando e aguarda os processos
wait
