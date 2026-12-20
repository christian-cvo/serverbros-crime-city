const assert = require("node:assert/strict");
const egg = require("../pelican/egg-serverbros-crime-city.json");

// Validate the checked-in Pelican schema, not the pre-v3 field names.
assert.equal(egg.meta.version, "PLCN_v3");
for (const key of ["name", "author", "description", "uuid"]) {
  assert.equal(typeof egg[key], "string", key);
  assert(egg[key].trim(), key);
}
assert(Object.values(egg.docker_images).some(Boolean), "container image");
assert(
  Object.values(egg.startup_commands).some((cmd) =>
    cmd.includes("apps/server/dist/index.js"),
  ),
  "server entry point",
);
assert(JSON.parse(egg.config.startup).done, "ready marker");
assert(egg.scripts.installation.script, "installation script");
const variables = new Set(egg.variables.map((v) => v.env_variable));
assert.equal(variables.size, egg.variables.length, "duplicate variables");
for (const name of [
  "SERVER_HOST",
  "SERVER_PORT",
  "PUBLIC_URL",
  "ALLOWED_ORIGINS",
])
  assert(variables.has(name), name);
console.log(
  `Validated ${egg.name} (${egg.meta.version}, ${variables.size} variables)`,
);
