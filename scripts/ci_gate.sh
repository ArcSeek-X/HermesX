#!/usr/bin/env bash

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

syntax_check() (
  cd python/analysis-service
  echo "==> backend-gate: Python syntax check"
  python -m py_compile main.py server.py src/analysis_service/auth.py src/analysis_service/application/analysis/analyzer.py src/analysis_service/application/notification/notification.py
  python -m py_compile src/analysis_service/config/__init__.py src/analysis_service/config/settings.py src/analysis_service/config/env_file.py src/analysis_service/config/registry.py
  python -m py_compile src/analysis_service/storage.py src/analysis_service/application/runtime/scheduler.py src/analysis_service/application/intelligence/search_service.py
  python -m py_compile src/analysis_service/application/market/market_analyzer.py src/analysis_service/domain/analysis/stock_analyzer.py
  python -m py_compile src/analysis_service/bootstrap/*.py ../../scripts/check_architecture.py
  python -m compileall -q data_provider ../agent-service/src
)

architecture_check() {
  echo "==> backend-gate: architecture import guard"
  python scripts/check_architecture.py --check --root python --baseline scripts/architecture_baseline.json
}

flake8_checks() {
  echo "==> backend-gate: flake8 critical checks"
  flake8 --config python/analysis-service/setup.cfg python scripts .github/scripts --count --select=E9,F63,F7,F82 --show-source --statistics
}

deterministic_checks() {
  echo "==> backend-gate: local deterministic checks"
  python -m unittest discover -s scripts/db/tests -v
  ./scripts/test.sh code
  ./scripts/test.sh yfinance
}

offline_test_suite() {
  echo "==> backend-gate: offline test suite"
  (cd python/agent-service && python -m pytest -m "not network")
  (cd python/analysis-service && python -m pytest -m "not network")
}

run_all() {
  syntax_check
  architecture_check
  flake8_checks
  deterministic_checks
  offline_test_suite
  echo "==> backend-gate: all checks passed"
}

phase="${1:-all}"

case "$phase" in
  all)
    run_all
    ;;
  syntax)
    syntax_check
    ;;
  architecture)
    architecture_check
    ;;
  flake8)
    flake8_checks
    ;;
  deterministic)
    deterministic_checks
    ;;
  offline-tests)
    offline_test_suite
    ;;
  *)
    echo "Usage: $0 [all|syntax|architecture|flake8|deterministic|offline-tests]" >&2
    exit 2
    ;;
esac
