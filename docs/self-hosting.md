# Self-hosting Dididesk

You run one server with Docker Compose. It serves the dashboard, the API and signaling behind Caddy, which gets HTTPS certificates for you, and it can run coturn next to them as your own relay. Video and input never pass through the Dididesk server itself, only through a relay if the route you pick uses one.

## What you need

- A Linux server with a public IP address, Docker and the Compose plugin. coturn uses host networking, so Docker Desktop isn't a supported place to run it.
- A domain name, such as `desk.example.com`.
- A second name, such as `turn.example.com`, if you run coturn. It has to differ from the first.

## Quick start

1. **Point DNS at the server.** Create an `A` record for each name. Skip `AAAA` records unless you've enabled IPv6 in Docker, because otherwise every IPv6 visitor looks like the same address to the rate limiter and they lock each other out.
2. **Open the ports** listed below.
3. **Get the code and create your settings.**

   ```sh
   git clone https://github.com/lucideproxy/opendesk dididesk
   cd dididesk/deploy
   ./setup.sh
   ```

   `setup.sh` writes `.env` with fresh secrets and never overwrites values you've already set. Edit `DOMAIN` and choose your routes.

4. **Start it.**

   ```sh
   docker compose up -d --build
   ```

5. **Create your account** at `https://desk.example.com` straight away. The first account is yours, and sign-up closes behind it.

## Accounts

`SIGNUP` in `.env` is `first`, `open` or `closed`. To add someone, set `SIGNUP=open`, run `docker compose up -d`, let them register, then set it back to `first` and run `docker compose up -d` again. While it's `open`, anyone who finds the server can register and use your relay.

If sign-up is already closed when you first visit, someone else registered before you. There's nothing of yours in the database yet, so delete it and start again:

```sh
docker compose down
docker volume rm dididesk_data
docker compose up -d
```

## Ports

| Port          | Protocol    | Used by | Needed for                                       |
| ------------- | ----------- | ------- | ------------------------------------------------ |
| 80            | TCP         | Caddy   | Certificates and the redirect to HTTPS           |
| 443           | TCP and UDP | Caddy   | Dashboard, API and signaling (UDP is HTTP/3)     |
| 3478          | TCP and UDP | coturn  | TURN and STUN                                    |
| 5349          | TCP         | coturn  | TURN over TLS                                    |
| 49160 - 49400 | UDP         | coturn  | Relayed media, set by `TURN_MIN_PORT` and `_MAX` |

Without coturn you only need 80 and 443.

## Choosing routes

`DIDIDESK_ROUTES` is an ordered list of `cloudflare`, `coturn` and `direct`. The viewer tries them in that order, gives each one about four seconds (`ROUTE_TIMEOUT_MS`), and then remembers which one worked for each computer. The server won't start if a route you list is missing its settings.

**`direct`** connects the two machines to each other. It costs you nothing and has the least delay, but it fails behind strict firewalls and some NATs, and each side learns the other's IP address. It finds public addresses through `stun:stun.cloudflare.com:3478`; with coturn running you can set `STUN_URLS=stun:turn.example.com:3478` to keep Cloudflare out of it.

**`cloudflare`** relays through Cloudflare's TURN service. There's nothing to run and no ports to open, but you need a Cloudflare account, relayed traffic is billed to it, and TURN over TLS is only offered on Cloudflare's own hostname, so a network that only lets your domain through won't reach it. Create a TURN key in the Cloudflare dashboard and set `TURN_KEY_ID` and `TURN_KEY_API_TOKEN`.

**`coturn`** relays through your own server, on your own domain, including over TLS. Relayed video uses your bandwidth both in and out, and you're the one keeping it patched and reachable.

Putting a relay first works on more networks and hides IP addresses, at the price of some delay and relay traffic you didn't strictly need. Putting `direct` first reverses that.

## Running coturn

Set these in `.env`, then run `docker compose up -d`:

```sh
DIDIDESK_ROUTES=coturn,direct
COMPOSE_PROFILES=coturn
TURN_DOMAIN=turn.example.com
TURN_EXTERNAL_IP=203.0.113.20
```

`TURN_EXTERNAL_IP` is the public address of the TURN server. coturn waits for Caddy to obtain the certificate for `TURN_DOMAIN`, and picks up renewals within an hour.

coturn refuses to relay to private, loopback and link-local ranges, and to the server's own addresses, so nobody with an account can use it to reach your internal network. If machines on the server's network have public IPv6 addresses, also set `TURN_LISTEN_IP` to the server's IPv4 address, which turns off IPv6 relaying. The one case this gets in the way of is a **controlled computer on a network that blocks outgoing UDP**: both ends then have to meet on the relay, which means coturn relaying to itself. Set `TURN_ALLOW_SELF_RELAY=true` for that, knowing it also lets signed-in users send UDP to services listening on the TURN server's public address.

If you already run coturn elsewhere with `use-auth-secret`, set `TURN_DOMAIN`, `TURN_PORT`, `TURN_TLS_PORT` and `COTURN_SECRET` to match it and leave `COMPOSE_PROFILES` empty. Caddy will log that it can't get a certificate for that name, which you can ignore.

### TURN on port 443

Some networks only allow port 443, and Caddy already has it. Only one of them can own that port on a given address, so you have two choices.

- **Keep 5349** (the default). It needs nothing extra and gets through most networks, but not the ones that allow 443 alone.
- **Use a second public IP.** Point `DOMAIN` at the first and `TURN_DOMAIN` at the second, then set:

  ```sh
  CADDY_HTTPS_IP=203.0.113.10
  TURN_LISTEN_IP=203.0.113.20
  TURN_EXTERNAL_IP=203.0.113.20
  TURN_TLS_PORT=443
  ```

  On clouds that NAT public addresses, `CADDY_HTTPS_IP` and `TURN_LISTEN_IP` are the private addresses behind your two public ones, and `TURN_EXTERNAL_IP` stays public. Port 80 must still reach Caddy on both.

## Upgrades

Back up first, because the server migrates its database when it starts and there's no downgrade.

```sh
git pull
docker compose pull caddy coturn
docker compose up -d --build
```

Once releases are published you can skip the local build and run the released image with `docker compose pull && docker compose up -d`.

## Backups

Everything lives in the `dididesk_data` volume, plus your `.env`. Losing `AUTH_SECRET` signs everyone out. Stop the server so the database is copied whole:

```sh
docker compose stop server
docker run --rm -v dididesk_data:/data -v "$PWD":/backup alpine:3.24 \
  tar czf /backup/dididesk-data.tar.gz -C /data .
docker compose start server
```

To restore, stop the server, set the current database aside and unpack the backup in its place:

```sh
docker compose stop server
docker run --rm -v dididesk_data:/data -v "$PWD":/backup alpine:3.24 sh -c \
  'cd /data && old=replaced-$(date +%s) && mkdir $old && mv dididesk.sqlite* $old && tar xzf /backup/dididesk-data.tar.gz'
docker compose start server
```

The old database stays in a `replaced-` folder inside the volume until you delete it.

## Troubleshooting

**The server keeps restarting.** `docker compose logs server` ends with a line starting `dididesk:` that names the setting. `coturn, but COTURN_URLS ... is not set` means `TURN_DOMAIN` is empty.

**coturn says it's waiting for a certificate.** `TURN_DOMAIN` doesn't resolve to this server, or port 80 is closed. `docker compose logs caddy` has the reason.

**The relay route never connects.** Check that 3478, the TLS port and the whole relay range are open in both the host firewall and your provider's, and that `TURN_EXTERNAL_IP` is the public address.

**Sign-in says the request came from another origin.** The address in the browser has to be exactly `https://DOMAIN`.

**A computer or an embedded site is refused although its settings are right.** Tokens live for minutes, so check that the clocks on the server and the other machine are synchronized.

**"Too many requests" for everyone at once.** The server sees one address for all visitors. That happens with IPv6 as described in the quick start, or with another proxy or CDN in front of Caddy, which this setup doesn't expect.
