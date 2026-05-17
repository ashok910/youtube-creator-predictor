#!/usr/bin/env bash
# ╔══════════════════════════════════════════════════════════════╗
# ║  CreatorIQ – YouTube Success Predictor                      ║
# ║  Ubuntu setup & run script                                  ║
# ╚══════════════════════════════════════════════════════════════╝
set -e

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; RESET='\033[0m'

info()    { echo -e "${CYAN}[INFO]${RESET}  $*"; }
success() { echo -e "${GREEN}[OK]${RESET}    $*"; }
warn()    { echo -e "${YELLOW}[WARN]${RESET}  $*"; }
error()   { echo -e "${RED}[ERROR]${RESET} $*"; exit 1; }

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"

# ── mode selection ───────────────────────────────────────────────
MODE="${1:-dev}"   # dev | docker | stop

banner() {
echo -e "${BOLD}${CYAN}"
cat << 'EOF'
  ____                _             ___ ___
 / ___|_ __ ___  __ _| |_ ___  _ _|_ _/ _ \
| |   | '__/ _ \/ _` | __/ _ \| '__| | | | |
| |___| | |  __/ (_| | || (_) | |  | | |_| |
 \____|_|  \___|\__,_|\__\___/|_| |___\__\_\
  YouTube Creator Success Predictor
EOF
echo -e "${RESET}"
}

banner

# ── stop mode ───────────────────────────────────────────────────
if [ "$MODE" = "stop" ]; then
    info "Stopping all CreatorIQ processes…"
    pkill -f "flask run"    2>/dev/null || true
    pkill -f "gunicorn"     2>/dev/null || true
    pkill -f "react-scripts" 2>/dev/null || true
    pkill -f "node.*start"  2>/dev/null || true
    success "All processes stopped."
    exit 0
fi

# ── docker mode ──────────────────────────────────────────────────
if [ "$MODE" = "docker" ]; then
    command -v docker >/dev/null 2>&1 || error "Docker not found. Install from https://docs.docker.com/get-docker/"
    command -v docker-compose >/dev/null 2>&1 || \
        docker compose version >/dev/null 2>&1 || \
        error "docker-compose not found."

    info "Building and starting Docker containers…"
    cd "$ROOT_DIR"
    [ -f .env ] || cp .env.example .env
    docker-compose up --build -d
    success "Containers started!"
    echo ""
    echo -e "  ${BOLD}Frontend:${RESET}  http://localhost:3000"
    echo -e "  ${BOLD}Backend:${RESET}   http://localhost:5000/api/health"
    echo ""
    info "To stop: docker-compose down"
    exit 0
fi

# ── dev mode (default) ──────────────────────────────────────────
info "Starting in DEV mode…"

# check Python
python3 --version >/dev/null 2>&1 || error "Python 3 not found. Install: sudo apt install python3 python3-pip python3-venv"
# check Node
node --version >/dev/null 2>&1 || error "Node.js not found. Install: sudo apt install nodejs npm  (or use nvm)"

# ── .env ────────────────────────────────────────────────────────
if [ ! -f "$ROOT_DIR/.env" ]; then
    cp "$ROOT_DIR/.env.example" "$ROOT_DIR/.env"
    warn ".env created from .env.example – add your YOUTUBE_API_KEY if you have one"
fi

# source env
set -a; source "$ROOT_DIR/.env" 2>/dev/null || true; set +a

# ── Python venv ──────────────────────────────────────────────────
VENV="$BACKEND_DIR/.venv"
if [ ! -d "$VENV" ]; then
    info "Creating Python virtual environment…"
    python3 -m venv "$VENV"
fi

info "Installing Python dependencies…"
"$VENV/bin/pip" install --quiet --upgrade pip
"$VENV/bin/pip" install --quiet -r "$BACKEND_DIR/requirements.txt"

# download textblob corpora (silent)
"$VENV/bin/python" -m textblob.download_corpora 2>/dev/null || true

success "Python environment ready."

# ── train model if not present ───────────────────────────────────
if [ ! -f "$BACKEND_DIR/models/lgbm_model.pkl" ]; then
    info "No trained model found. Training now on synthetic data (~30s)…"
    cd "$BACKEND_DIR"
    "$VENV/bin/python" -m services.trainer
    success "Model trained and saved."
fi

# ── Node dependencies ────────────────────────────────────────────
if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
    info "Installing Node.js dependencies (first run, may take a minute)…"
    cd "$FRONTEND_DIR"
    npm install --legacy-peer-deps --silent
    success "Node dependencies installed."
fi

# ── launch backend ───────────────────────────────────────────────
info "Starting Flask backend on :5000 …"
cd "$BACKEND_DIR"
YOUTUBE_API_KEY="${YOUTUBE_API_KEY:-}" \
"$VENV/bin/python" app.py &
BACKEND_PID=$!
echo $BACKEND_PID > /tmp/creatoriq_backend.pid

# wait for backend to be ready
for i in {1..20}; do
    sleep 1
    curl -sf http://localhost:5000/api/health >/dev/null 2>&1 && break
    [ $i -eq 20 ] && error "Backend failed to start. Check logs above."
done
success "Backend running (PID $BACKEND_PID)"

# ── launch frontend ──────────────────────────────────────────────
info "Starting React frontend on :3000 …"
cd "$FRONTEND_DIR"
BROWSER=none npm start &
FRONTEND_PID=$!
echo $FRONTEND_PID > /tmp/creatoriq_frontend.pid

echo ""
echo -e "${BOLD}${GREEN}═══════════════════════════════════════${RESET}"
echo -e "${BOLD}  CreatorIQ is running! 🚀${RESET}"
echo -e "${BOLD}${GREEN}═══════════════════════════════════════${RESET}"
echo ""
echo -e "  ${BOLD}Frontend:${RESET}  ${CYAN}http://localhost:3000${RESET}"
echo -e "  ${BOLD}Backend:${RESET}   ${CYAN}http://localhost:5000/api/health${RESET}"
echo ""
echo -e "  ${YELLOW}Press Ctrl+C to stop both servers${RESET}"
echo ""

# cleanup on exit
cleanup() {
    echo ""
    info "Shutting down…"
    kill $BACKEND_PID  2>/dev/null || true
    kill $FRONTEND_PID 2>/dev/null || true
    rm -f /tmp/creatoriq_backend.pid /tmp/creatoriq_frontend.pid
    success "Stopped."
}
trap cleanup EXIT INT TERM

wait
