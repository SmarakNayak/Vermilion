#!/usr/bin/env bash
# Builds ParadeDB's pg_search (BM25 full-text search) from source for PostgreSQL 19 and
# installs it into the system Postgres. Run as the ubuntu user (needs passwordless sudo);
# "1. Deploy Config" runs it before installing the Postgres config that preloads it.
#
# ParadeDB has no PG19 release yet (paradedb/paradedb#5405), so this builds a pinned commit
# of main. Once PG19 packages ship, replace this with the release package.
#
# Skips the build when the pinned commit is already installed. Postgres must have
# pg_search in shared_preload_libraries (postgres/postgresql.conf) and be restarted once
# after the first install.
set -euo pipefail

PARADEDB_COMMIT=20d964dd899e3d855a7d59185ecffc252f58d798
PGRX_VERSION=0.20.1
PG_MAJOR=19
PG_CONFIG=/usr/lib/postgresql/$PG_MAJOR/bin/pg_config
SRC_DIR=$HOME/src/paradedb
STAMP=/usr/share/postgresql/$PG_MAJOR/extension/pg_search.paradedb-commit

if [ "$(cat "$STAMP" 2>/dev/null)" = "$PARADEDB_COMMIT" ]; then
  echo "pg_search $PARADEDB_COMMIT already installed"
  exit 0
fi

# pg_search needs pgvector's types and links OpenBLAS; pgrx needs libclang and links with lld
# NEEDRESTART_MODE=l: list services needing a restart instead of restarting them (it restarted ordserver once)
sudo NEEDRESTART_MODE=l apt-get -y install libclang-dev lld libopenblas-dev "postgresql-server-dev-$PG_MAJOR" "postgresql-$PG_MAJOR-pgvector"

# Deploy Config runs this before Ord Deploy installs Rust
if [ ! -f "$HOME/.cargo/env" ]; then
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
fi
source "$HOME/.cargo/env"
if [ "$(cargo pgrx --version 2>/dev/null)" != "cargo-pgrx $PGRX_VERSION" ]; then
  cargo install --locked cargo-pgrx --version "$PGRX_VERSION"
fi

if [ ! -d "$SRC_DIR" ]; then
  mkdir -p "$(dirname "$SRC_DIR")"
  git clone --filter=blob:none https://github.com/paradedb/paradedb.git "$SRC_DIR"
fi
git -C "$SRC_DIR" fetch origin "$PARADEDB_COMMIT"
git -C "$SRC_DIR" checkout --detach "$PARADEDB_COMMIT"

cd "$SRC_DIR/pg_search"
cargo pgrx init "--pg$PG_MAJOR" "$PG_CONFIG"
# Low priority: this shares the machine with the indexer
nice -n 19 cargo pgrx install --release --sudo --pg-config "$PG_CONFIG" \
  --no-default-features --features "pg$PG_MAJOR"

echo "$PARADEDB_COMMIT" | sudo tee "$STAMP" > /dev/null
echo "pg_search $PARADEDB_COMMIT installed"
