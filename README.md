# React + Genie.jl

A small example of a React page calling a Julia API. Select **Check connection** to request `GET /api/stack` and display the stack returned by Genie.

## Requirements

- Julia 1.13 with Genie.jl 6.4
- Node.js 24.15 or newer in the 24.x series, with npm
- Caddy 2 for serving the production build

## Development

Start Genie in one terminal from the repository root.

```sh
julia --startup-file=no --project=backend -e 'using Pkg; Pkg.instantiate()'
julia --startup-file=no --project=backend backend/bootstrap.jl
```

You can also launch Genie with `./backend/bin/server` or `backend\bin\server.bat` on Windows.

Start Vite in a second terminal.

```sh
cd frontend
npm ci --ignore-scripts
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Vite forwards `/api` to Genie on `127.0.0.1:8000`. The browser calls the API through the same origin.

```sh
curl -fsS http://127.0.0.1:3000/api/stack
# {"frontend":"React","backend":"Julia"}
```

Existing API clients can still call `GET http://127.0.0.1:8000/` directly.

## Production build

Keep Genie running. Build the frontend and start Caddy from the repository root.

```sh
npm --prefix frontend ci --ignore-scripts
npm --prefix frontend run build
caddy run --config Caddyfile
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080). Caddy serves `frontend/dist` and proxies `/api` to Genie. The example binds to loopback by default. For a public deployment on the same host, point your domain at Caddy and set `SITE_ADDRESS` to that hostname and `SITE_BIND` to the public listener address, such as `0.0.0.0` for IPv4. Open ports 80 and 443 for Caddy's [automatic HTTPS](https://caddyserver.com/docs/automatic-https).

Genie listens on loopback, handles GET and HEAD, limits request size and time, and returns generic JSON errors. The production site applies a Content Security Policy and serves static files from the build directory. Cross-origin browser access is disabled.

## Checks and updates

Run these commands from the repository root after installing dependencies.

```sh
julia --startup-file=no --project=backend -e 'using Pkg; Pkg.test()'
npm --prefix frontend test
npm --prefix frontend run build
npm --prefix frontend audit --audit-level=moderate
```

GitHub Actions runs these checks on pull requests and on `main`. Dependabot checks npm, Julia, and GitHub Actions weekly. Commit `backend/Manifest.toml` and `frontend/package-lock.json` whenever dependency updates change them.
