import fs from "node:fs";

export function loadEnvFiles(filePaths) {
  const loaded = [];
  for (const filePath of filePaths) {
    if (!fs.existsSync(filePath)) continue;
    const keys = loadEnvFile(filePath);
    loaded.push({ filePath, keys });
  }
  return loaded;
}

export function requireOpenAiApiKey() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is required. Add it to app/.env as OPENAI_API_KEY=sk-...");
  }
  if (/\s/.test(apiKey)) {
    throw new Error(
      "OPENAI_API_KEY contains whitespace. In app/.env, put only the key after OPENAI_API_KEY=, with no command or extra text on that line.",
    );
  }
  if (!apiKey.startsWith("sk-")) {
    throw new Error("OPENAI_API_KEY does not look like an OpenAI API key; it should start with sk-.");
  }
  return apiKey;
}

function loadEnvFile(filePath) {
  const keys = [];
  const text = fs.readFileSync(filePath, "utf8");
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const normalized = line.startsWith("export ") ? line.slice("export ".length).trim() : line;
    const equalsIndex = normalized.indexOf("=");
    if (equalsIndex === -1) continue;

    const key = normalized.slice(0, equalsIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    if (process.env[key] !== undefined) continue;

    process.env[key] = parseEnvValue(normalized.slice(equalsIndex + 1).trim());
    keys.push(key);
  }
  return keys;
}

function parseEnvValue(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    const unquoted = value.slice(1, -1);
    if (value.startsWith("'")) return unquoted;
    return unquoted
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, "\r")
      .replace(/\\t/g, "\t")
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, "\\");
  }

  const commentIndex = value.search(/\s#/);
  return (commentIndex === -1 ? value : value.slice(0, commentIndex)).trim();
}
