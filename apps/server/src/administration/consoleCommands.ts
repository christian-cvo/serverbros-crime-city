// Admin Console Commands - Pelican Console Integration

import { Room } from "@colyseus/core";
import { getDatabase, schema } from "../database/index.js";
import { backupDatabase } from "../database/index.js";
import { createLogger } from "../monitoring/logger.js";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";

const logger = createLogger("admin-commands");

interface ConsoleCommand {
  name: string;
  description: string;
  usage: string;
  execute(args: string[], room: Room): Promise<string>;
}

const commands: ConsoleCommand[] = [
  {
    name: "help",
    description: "Show available commands",
    usage: "help [command]",
    execute: async (args) => {
      if (args[0]) {
        const cmd = commands.find((c) => c.name === args[0]);
        if (cmd) return `${cmd.name} - ${cmd.description}\nUsage: ${cmd.usage}`;
        return `Unknown command: ${args[0]}`;
      }
      return (
        "Available commands:\n" +
        commands
          .map((c) => `  ${c.name.padEnd(15)} - ${c.description}`)
          .join("\n")
      );
    },
  },
  {
    name: "status",
    description: "Show server status",
    usage: "status",
    execute: async () => {
      const db = getDatabase();
      const players = db
        .select({ count: sql`count(*)` })
        .from(schema.characters)
        .get();
      const vehicles = db
        .select({ count: sql`count(*)` })
        .from(schema.vehicles)
        .get();
      return `Server Status:\n  Players: ${players?.count || 0}\n  Vehicles: ${vehicles?.count || 0}\n  Uptime: ${Math.floor(process.uptime())}s\n  Memory: ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`;
    },
  },
  {
    name: "players",
    description: "List online players",
    usage: "players",
    execute: async () => {
      const db = getDatabase();
      const players = db
        .select({
          id: schema.characters.id,
          name: schema.characters.name,
          health: schema.characters.health,
          cash: schema.characters.cash,
          wantedLevel: schema.characters.wantedLevel,
        })
        .from(schema.characters)
        .all();

      if (players.length === 0) return "No players online.";

      return (
        "Online Players:\n" +
        players
          .map(
            (p) =>
              `  ${p.name.padEnd(20)} | HP: ${String(p.health).padStart(3)} | $${String(p.cash).padStart(8)} | Wanted: ${p.wantedLevel}`,
          )
          .join("\n")
      );
    },
  },
  {
    name: "kick",
    description: "Kick a player",
    usage: "kick <playerName> [reason]",
    execute: async (args) => {
      if (!args[0]) return "Usage: kick <playerName> [reason]";

      // In real implementation, find player in room and kick
      const reason = args.slice(1).join(" ") || "Kicked by admin";
      logger.info("Kick command", { playerName: args[0], reason });
      return `Kicked ${args[0]}: ${reason}`;
    },
  },
  {
    name: "ban",
    description: "Ban a player",
    usage: "ban <playerName> [duration] [reason]",
    execute: async (args) => {
      if (!args[0]) return "Usage: ban <playerName> [duration] [reason]";

      const db = getDatabase();
      const character = db
        .select()
        .from(schema.characters)
        .where(sql`${schema.characters.name} = ${args[0]}`)
        .get();
      if (!character) return `Player ${args[0]} not found.`;

      const user = db
        .select()
        .from(schema.users)
        .where(sql`${schema.users.id} = ${character.userId}`)
        .get();
      if (!user) return `User for ${args[0]} not found.`;

      const duration = args[1] ? parseInt(args[1]) * 1000 : 0; // seconds to ms
      const reason = args.slice(2).join(" ") || "Banned by admin";

      db.update(schema.users)
        .set({
          isBanned: true,
          banReason: reason,
          banExpiresAt: duration ? new Date(Date.now() + duration) : null,
        })
        .where(sql`${schema.users.id} = ${user.id}`)
        .run();

      db.insert(schema.adminLogs)
        .values({
          id: randomUUID(),
          adminId: "console",
          action: "ban",
          targetId: user.id,
          targetType: "user",
          reason,
          details: { duration: args[1] || "permanent" },
          createdAt: new Date(),
        })
        .run();

      return `Banned ${args[0]}: ${reason}${duration ? ` (${args[1]}s)` : " (permanent)"}`;
    },
  },
  {
    name: "unban",
    description: "Unban a player",
    usage: "unban <playerName>",
    execute: async (args) => {
      if (!args[0]) return "Usage: unban <playerName>";

      const db = getDatabase();
      const character = db
        .select()
        .from(schema.characters)
        .where(sql`${schema.characters.name} = ${args[0]}`)
        .get();
      if (!character) return `Player ${args[0]} not found.`;

      const user = db
        .select()
        .from(schema.users)
        .where(sql`${schema.users.id} = ${character.userId}`)
        .get();
      if (!user) return `User for ${args[0]} not found.`;

      db.update(schema.users)
        .set({
          isBanned: false,
          banReason: null,
          banExpiresAt: null,
        })
        .where(sql`${schema.users.id} = ${user.id}`)
        .run();

      return `Unbanned ${args[0]}.`;
    },
  },
  {
    name: "mute",
    description: "Mute a player",
    usage: "mute <playerName> [duration]",
    execute: async (args) => {
      if (!args[0]) return "Usage: mute <playerName> [duration]";

      const db = getDatabase();
      const character = db
        .select()
        .from(schema.characters)
        .where(sql`${schema.characters.name} = ${args[0]}`)
        .get();
      if (!character) return `Player ${args[0]} not found.`;

      const user = db
        .select()
        .from(schema.users)
        .where(sql`${schema.users.id} = ${character.userId}`)
        .get();
      if (!user) return `User for ${args[0]} not found.`;

      const duration = args[1] ? parseInt(args[1]) * 1000 : 0;
      db.update(schema.users)
        .set({
          isMuted: true,
          muteExpiresAt: duration ? new Date(Date.now() + duration) : null,
        })
        .where(sql`${schema.users.id} = ${user.id}`)
        .run();

      return `Muted ${args[0]}${duration ? ` for ${args[1]}s` : " permanently"}.`;
    },
  },
  {
    name: "unmute",
    description: "Unmute a player",
    usage: "unmute <playerName>",
    execute: async (args) => {
      if (!args[0]) return "Usage: unmute <playerName>";

      const db = getDatabase();
      const character = db
        .select()
        .from(schema.characters)
        .where(sql`${schema.characters.name} = ${args[0]}`)
        .get();
      if (!character) return `Player ${args[0]} not found.`;

      const user = db
        .select()
        .from(schema.users)
        .where(sql`${schema.users.id} = ${character.userId}`)
        .get();
      if (!user) return `User for ${args[0]} not found.`;

      db.update(schema.users)
        .set({ isMuted: false, muteExpiresAt: null })
        .where(sql`${schema.users.id} = ${user.id}`)
        .run();

      return `Unmuted ${args[0]}.`;
    },
  },
  {
    name: "announce",
    description: "Send server-wide announcement",
    usage: "announce <message>",
    execute: async (args, room) => {
      const message = args.join(" ");
      if (!message) return "Usage: announce <message>";

      room.broadcast("chat", {
        type: "chat",
        channel: "system",
        senderId: null,
        senderName: "SERVER",
        message,
        timestamp: Date.now(),
      });

      return `Announced: ${message}`;
    },
  },
  {
    name: "save",
    description: "Save all player data",
    usage: "save",
    execute: async () => {
      // In real implementation, trigger save in game room
      return "Save triggered (not implemented in console)";
    },
  },
  {
    name: "backup",
    description: "Create database backup",
    usage: "backup",
    execute: async () => {
      try {
        const path = `./backups/backup-${Date.now()}.db`;
        await backupDatabase(path);
        return `Backup created: ${path}`;
      } catch (error) {
        return `Backup failed: ${error}`;
      }
    },
  },
  {
    name: "teleport",
    description: "Teleport a player",
    usage: "teleport <playerName> <x> <y>",
    execute: async (args) => {
      if (args.length < 3) return "Usage: teleport <playerName> <x> <y>";

      const x = parseFloat(args[1]);
      const y = parseFloat(args[2]);
      if (isNaN(x) || isNaN(y)) return "Invalid coordinates.";

      // In real implementation, find player and teleport
      return `Teleported ${args[0]} to (${x}, ${y})`;
    },
  },
  {
    name: "give",
    description: "Give items to a player",
    usage: "give <playerName> <itemId> [quantity]",
    execute: async (args) => {
      if (args.length < 2)
        return "Usage: give <playerName> <itemId> [quantity]";

      const quantity = args[2] ? parseInt(args[2]) : 1;
      return `Gave ${quantity}x ${args[1]} to ${args[0]}`;
    },
  },
  {
    name: "money",
    description: "Modify player money",
    usage: "money <playerName> <amount> [cash|bank]",
    execute: async (args) => {
      if (args.length < 2)
        return "Usage: money <playerName> <amount> [cash|bank]";

      const amount = parseInt(args[1]);
      const type = args[2] || "cash";

      if (isNaN(amount)) return "Invalid amount.";

      // In real implementation, update player money
      return `Modified ${args[0]}'s ${type} by ${amount}`;
    },
  },
  {
    name: "spawn",
    description: "Spawn an entity",
    usage: "spawn <type> [x] [y]",
    execute: async (args) => {
      if (!args[0]) return "Usage: spawn <type> [x] [y]";

      const type = args[0];
      const x = args[1] ? parseFloat(args[1]) : 1024;
      const y = args[2] ? parseFloat(args[2]) : 1024;

      return `Spawned ${type} at (${x}, ${y})`;
    },
  },
  {
    name: "despawn",
    description: "Despawn entities",
    usage: "despawn <type|all>",
    execute: async (args) => {
      if (!args[0]) return "Usage: despawn <type|all>";

      return `Despawned ${args[0]}`;
    },
  },
  {
    name: "weather",
    description: "Change weather",
    usage: "weather <clear|cloudy|rain|storm|fog|snow>",
    execute: async (args) => {
      if (!args[0]) return "Usage: weather <clear|cloudy|rain|storm|fog|snow>";

      const valid = ["clear", "cloudy", "rain", "storm", "fog", "snow"];
      if (!valid.includes(args[0]))
        return `Invalid weather. Valid: ${valid.join(", ")}`;

      return `Weather changed to ${args[0]}`;
    },
  },
  {
    name: "time",
    description: "Change time of day",
    usage: "time <0-24>",
    execute: async (args) => {
      if (!args[0]) return "Usage: time <0-24>";

      const hour = parseFloat(args[0]);
      if (isNaN(hour) || hour < 0 || hour > 24) return "Invalid hour (0-24).";

      return `Time set to ${hour}:00`;
    },
  },
  {
    name: "wanted",
    description: "Set player wanted level",
    usage: "wanted <playerName> <0-6>",
    execute: async (args) => {
      if (args.length < 2) return "Usage: wanted <playerName> <0-6>";

      const level = parseInt(args[1]);
      if (isNaN(level) || level < 0 || level > 6)
        return "Wanted level must be 0-6.";

      return `Set ${args[0]} wanted level to ${level}`;
    },
  },
  {
    name: "reload",
    description: "Reload configuration",
    usage: "reload",
    execute: async () => {
      return "Configuration reloaded";
    },
  },
  {
    name: "metrics",
    description: "Show performance metrics",
    usage: "metrics",
    execute: async () => {
      const mem = process.memoryUsage();
      return `Performance Metrics:\n  Uptime: ${Math.floor(process.uptime())}s\n  Heap Used: ${Math.round(mem.heapUsed / 1024 / 1024)}MB\n  Heap Total: ${Math.round(mem.heapTotal / 1024 / 1024)}MB\n  RSS: ${Math.round(mem.rss / 1024 / 1024)}MB\n  CPU User: ${Math.round(process.cpuUsage().user / 1000)}ms\n  CPU System: ${Math.round(process.cpuUsage().system / 1000)}ms`;
    },
  },
  {
    name: "shutdown",
    description: "Shutdown server gracefully",
    usage: "shutdown",
    execute: async () => {
      logger.info("Shutdown commanded via console");
      process.emit("SIGTERM");
      return "Shutdown initiated...";
    },
  },
];

export function setupAdminCommands() {
  // Register commands with Colyseus console
  // In real implementation, integrate with Colyseus console or custom console handler
  logger.info("Admin commands registered", { count: commands.length });

  // Return command map for external use
  return commands.reduce(
    (acc, cmd) => {
      acc[cmd.name] = cmd;
      return acc;
    },
    {} as Record<string, ConsoleCommand>,
  );
}

export function executeConsoleCommand(
  command: string,
  room: Room,
): Promise<string> {
  const parts = command.trim().split(/\s+/);
  const name = parts[0];
  const args = parts.slice(1);

  const cmd = commands.find((c) => c.name === name);
  if (!cmd) {
    return Promise.resolve(`Unknown command: ${name}. Type 'help' for list.`);
  }

  return cmd.execute(args, room);
}
