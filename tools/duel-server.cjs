// Local-only two-browser fixture. Use the actual room, simulation, transport
// and production client. Stationary test players must not be killed by NPCs
// while a software renderer is taking screenshots.
const { createServer } = require("node:http");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const fromServer = createRequire(
  require.resolve("../apps/server/package.json"),
);
const { Server } = fromServer("@colyseus/core");
const { WebSocketTransport } = fromServer("@colyseus/ws-transport");
const { Arena } = fromServer("@serverbros/shared");
const express = fromServer("express");

exports.startDuel = async function startDuel() {
  const { GameRoom, liveGames } = fromServer("./dist/rooms/GameRoom.js");
  class DuelRoom extends GameRoom {
    constructor() {
      super(new Arena({ zombies: false }));
    }
  }
  const app = express();
  app.get("/api/v1/rooms", (_request, res) =>
    res.json({ count: liveGames.size }),
  );
  app.use(express.static(join(__dirname, "../apps/client/dist")));
  const http = createServer(app);
  const server = new Server({
    transport: new WebSocketTransport({ server: http }),
    greet: false,
  });
  server.define("game", DuelRoom);
  await server.listen(0, "127.0.0.1");
  return {
    origin: `http://127.0.0.1:${http.address().port}`,
    close: () => server.gracefullyShutdown(false),
  };
};
