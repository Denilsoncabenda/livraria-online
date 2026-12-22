/**
 * Script de Backup Automatizado do Banco de Dados MySQL
 * Execução: npm run db:backup (ou node scripts/backup-db.js)
 *
 * Cria um dump SQL na pasta `storage/backups/` com data e hora.
 * Auto-detecta `mysqldump.exe` nas instalações do MySQL Community Server no Windows
 * (priorizando a versão mais recente) ou no PATH do sistema.
 * Mantém no máximo os últimos 15 backups (rotação automática).
 */

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

// Carrega variáveis do .env (sem sobrescrever variáveis já definidas no ambiente)
try {
  const envContent = fs.readFileSync(path.join(process.cwd(), ".env"), "utf-8");
  for (const line of envContent.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
      const sepIndex = trimmed.indexOf("=");
      const key = trimmed.slice(0, sepIndex).trim();
      const val = trimmed
        .slice(sepIndex + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
} catch {}

const DATABASE_URL = process.env.DATABASE_URL;
const BACKUP_DIR = path.join(process.cwd(), "storage", "backups");
const MAX_BACKUPS = 15;

function parseDbUrl(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "mysql:") return null;
    const database = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
    if (!database) return null;

    return {
      user: decodeURIComponent(parsed.username || "root"),
      password: decodeURIComponent(parsed.password || ""),
      host: parsed.hostname || "localhost",
      port: parsed.port || "3306",
      database,
    };
  } catch {
    return null;
  }
}

function parseVersionParts(folderName) {
  const match = folderName.match(/(\d+(?:\.\d+)*)/);
  if (!match) return [0];
  return match[1].split(".").map((n) => parseInt(n, 10) || 0);
}

function compareVersionsDesc(a, b) {
  const partsA = parseVersionParts(a);
  const partsB = parseVersionParts(b);
  const len = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < len; i++) {
    const diff = (partsB[i] || 0) - (partsA[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function findMysqldumpBinary() {
  const mysqlRoots = [
    path.join(process.env.ProgramFiles || "C:\\Program Files", "MySQL"),
    path.join(
      process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)",
      "MySQL"
    ),
  ];

  for (const root of mysqlRoots) {
    if (!fs.existsSync(root)) continue;
    try {
      const candidates = fs
        .readdirSync(root, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && entry.name.startsWith("MySQL Server"))
        .map((entry) => entry.name)
        .sort(compareVersionsDesc);

      for (const dirName of candidates) {
        const candidate = path.join(root, dirName, "bin", "mysqldump.exe");
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      }
    } catch {}
  }

  // Fallback para mysqldump disponível no PATH do sistema
  return "mysqldump";
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function safeUnlink(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {}
}

function rotateBackups() {
  try {
    const files = fs
      .readdirSync(BACKUP_DIR)
      .filter((f) => f.startsWith("backup-") && f.endsWith(".sql"))
      .map((f) => ({
        name: f,
        time: fs.statSync(path.join(BACKUP_DIR, f)).mtime.getTime(),
      }))
      .sort((a, b) => b.time - a.time);

    if (files.length > MAX_BACKUPS) {
      const toDelete = files.slice(MAX_BACKUPS);
      for (const item of toDelete) {
        safeUnlink(path.join(BACKUP_DIR, item.name));
        console.log(`[BACKUP] Backup antigo removido: ${item.name}`);
      }
    }
  } catch (err) {
    console.error("[BACKUP] Erro na rotação de backups:", err.message);
  }
}

function createBackup() {
  ensureDir(BACKUP_DIR);

  const dbConfig = parseDbUrl(DATABASE_URL);
  if (!dbConfig) {
    console.error(
      "[BACKUP ERRO] DATABASE_URL ausente ou inválida no ficheiro .env."
    );
    process.exit(1);
  }

  const mysqldumpBin = findMysqldumpBinary();
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const safeDbName = dbConfig.database.replace(/[^a-zA-Z0-9_-]/g, "_");
  const backupFileName = `backup-${safeDbName}-${timestamp}.sql`;
  const backupFilePath = path.join(BACKUP_DIR, backupFileName);

  // Sem shell e sem palavra-passe nos argumentos (passada via MYSQL_PWD)
  const args = [
    "--host",
    dbConfig.host,
    "--port",
    dbConfig.port,
    "--user",
    dbConfig.user,
    "--single-transaction",
    "--routines",
    "--triggers",
    dbConfig.database,
  ];

  const env = { ...process.env };
  if (dbConfig.password) {
    env.MYSQL_PWD = dbConfig.password;
  } else {
    delete env.MYSQL_PWD;
  }

  console.log(`[BACKUP] Iniciando backup do banco '${dbConfig.database}' (${dbConfig.host}:${dbConfig.port})...`);
  console.log(`[BACKUP] Binário: ${mysqldumpBin}`);

  const writeStream = fs.createWriteStream(backupFilePath);
  let stderrOutput = "";
  let finalized = false;

  const child = spawn(mysqldumpBin, args, {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  child.stdout.pipe(writeStream);
  child.stderr.on("data", (chunk) => {
    stderrOutput += chunk.toString();
  });

  const fail = (message) => {
    if (finalized) return;
    finalized = true;
    writeStream.destroy();
    safeUnlink(backupFilePath);
    console.error(`\n[BACKUP ERRO] ${message}`);
    process.exitCode = 1;
  };

  child.on("error", (err) => {
    fail(
      `Não foi possível executar '${mysqldumpBin}': ${err.message}. Verifique se o MySQL Community Server está instalado.`
    );
  });

  writeStream.on("error", (err) => {
    child.kill();
    fail(`Erro ao gravar ficheiro de backup: ${err.message}`);
  });

  child.on("close", (code) => {
    if (finalized) return;
    if (code !== 0) {
      fail(
        `mysqldump terminou com código ${code}. ${stderrOutput.trim()}`
      );
      return;
    }

    writeStream.end(() => {
      finalized = true;
      try {
        const stat = fs.statSync(backupFilePath);
        if (stat.size === 0) {
          safeUnlink(backupFilePath);
          console.error("\n[BACKUP ERRO] O dump gerado ficou vazio e foi removido.");
          process.exitCode = 1;
          return;
        }

        console.log(`\n[BACKUP SUCESSO] Backup gerado com sucesso!`);
        console.log(`   Arquivo: ${backupFilePath}`);
        console.log(`   Tamanho: ${(stat.size / 1024).toFixed(2)} KB\n`);
        rotateBackups();
      } catch (err) {
        console.error("[BACKUP ERRO] Não foi possível verificar o backup:", err.message);
        process.exitCode = 1;
      }
    });
  });
}

createBackup();
