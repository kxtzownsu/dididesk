#!/bin/sh
set -eu

cd "$(dirname "$0")"
umask 077

[ -f .env ] || cp .env.example .env
chmod 600 .env

for name in AUTH_SECRET COTURN_SECRET; do
  if grep -q "^$name=$" .env; then
    secret=$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')
    [ "${#secret}" -eq 64 ] || { echo "could not generate $name" >&2; exit 1; }
    sed "s/^$name=\$/$name=$secret/" .env >.env.next
    mv .env.next .env
    echo "generated $name"
  fi
done

cat <<NEXT
Edit $(pwd)/.env, then run:

  docker compose up -d --build

Create your account at https://<your domain> straight away. Sign-up closes after the first one.
NEXT
