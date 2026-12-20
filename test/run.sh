#!/bin/sh
export POSTGRES_URL=postgres://postgres@127.0.0.1:5544/barca NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1
psql -q "$POSTGRES_URL" -c 'drop schema if exists barca cascade' 2>/dev/null
node test/e2e.mjs
