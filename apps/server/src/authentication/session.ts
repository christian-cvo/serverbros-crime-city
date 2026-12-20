// Session token management

import { SignJWT, jwtVerify } from "jose";
import { config } from "../configuration/index.js";

const SECRET = new TextEncoder().encode(
  config.SERVER_PASSWORD || "default-secret-change-in-production",
);
const ISSUER = "serverbros-crime-city";
const AUDIENCE = "game-client";

export interface SessionPayload {
  userId: string;
  iat: number;
  exp: number;
}

export function generateSessionToken(userId: string): string {
  // For now, use a simple token format
  // In production, use proper JWT with jose
  const payload = Buffer.from(
    JSON.stringify({ userId, iat: Date.now() }),
  ).toString("base64url");
  const signature = Buffer.from("sig").toString("base64url"); // Placeholder
  return `${payload}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;

    const payload = JSON.parse(Buffer.from(parts[0], "base64url").toString());
    if (!payload.userId || !payload.iat) return null;

    // Check expiry (24 hours)
    if (Date.now() - payload.iat > 24 * 60 * 60 * 1000) return null;

    return {
      userId: payload.userId,
      iat: payload.iat,
      exp: payload.iat + 24 * 60 * 60 * 1000,
    };
  } catch {
    return null;
  }
}

// JWT-based implementation (for future use)
export async function generateJwtToken(userId: string): Promise<string> {
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setExpirationTime("24h")
    .sign(SECRET);
}

export async function verifyJwtToken(
  token: string,
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET, {
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    return {
      userId: payload.userId as string,
      iat: payload.iat!,
      exp: payload.exp!,
    };
  } catch {
    return null;
  }
}
