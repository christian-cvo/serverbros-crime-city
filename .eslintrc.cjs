module.exports = {
  root: true,
  env: { es2022: true },
  parser: "@typescript-eslint/parser",
  parserOptions: { ecmaVersion: 2022, sourceType: "module" },
  plugins: ["@typescript-eslint"],
  extends: ["eslint:recommended", "plugin:@typescript-eslint/recommended"],
  overrides: [
    { files: ["apps/client/**/*"], env: { browser: true } },
    { files: ["apps/server/**/*", "**/test/**/*"], env: { node: true } },
  ],
};
