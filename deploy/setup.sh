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
Edit $(pwd)/.env, then create your account while sign-up is open:

  SIGNUP=true docker compose up -d --build

Sign up in the browser, then close sign-up again:

  docker compose up -d
NEXT
