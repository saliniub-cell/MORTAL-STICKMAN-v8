# MORTAL STICKMAN online

## Run locally
    npm install
    npm start        # open http://localhost:3000, pick World 4 -> Enter Arena

## Deploy on Render
1. Put this folder in a GitHub repo (server.js, package.json, render.yaml, public/).
2. Render dashboard -> New -> Blueprint (or Web Service) -> pick the repo.
   Build command: `npm install`  Start command: `node server.js`
3. Open your onrender.com URL. Everyone who opens it can join World 4 (room codes make private arenas).
4. GIF search (optional): create a free key at developers.giphy.com, add it in Render as env var `GIPHY_KEY`.
   Without it, players can still paste any https GIF link.

Notes: the free plan sleeps after idle time (first visit takes ~30s to wake). WebSockets work on Render out of the box.
