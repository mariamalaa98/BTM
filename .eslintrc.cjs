module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  ignorePatterns: ["dist", "node_modules", ".power", "src/generated", "Webresource"],
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:react-hooks/recommended",
  ],
  parser: "@typescript-eslint/parser",
  plugins: ["@typescript-eslint"],
  rules: {
    "@typescript-eslint/no-explicit-any": "warn",
  },
};
