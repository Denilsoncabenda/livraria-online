/**
 * Script de Backup Automatizado do Banco de Dados MySQL
 * Execução: npm run db:backup (ou node scripts/backup-db.js)
 * 
 * Cria um dump compactado na pasta `storage/backups/` com data e hora.
 * Auto-detecta mysqldump no Laragon, XAMPP, WampServer e MySQL Server.
 * Mantém no máximo os últimos 15 backups (rotação automática).
 */

const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

// Carrega variáveis do .env
try {
  const envContent = fs.readFileSync(path.join(process.cwd(), ".env"), "utf-8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
      const [key, ...vals] = trimmed.split("=");
      const val = vals.join("=").replace(/^["']|["']$/g, "");
      process.env[key.trim()] = val;
    }
  }
} catch {}

const DATABASE_URL = process.env.DATABASE_URL || "mysql://root:@localhost:3306/livraria_online";
const BACKUP_DIR = path.join(process.cwd(), "storage", "backups");
const MAX_BACKUPS = 15;

function parseDbUrl(url) {
  try {
    const parsed = new URL(url);
    return {
      user: parsed.username || "root",
      password: parsed.password || "",
      host: parsed.hostname || "localhost",
      port: parsed.port || "3306",
      database: parsed.pathname.replace(/^\//, "") || "livraria_online",
    };
  } catch (e) {
    return null;
  }
}

function findMysqldumpBinary() {
  // 1. Procura dinamicamente em pastas do Laragon
  const laragonMysqlRoot = "C:\\laragon\\bin\\mysql";
  if (fs.existsSync(laragonMysqlRoot)) {
    try {
      const versions = fs.readdirSync(laragonMysqlRoot);
      for (const ver of versions) {
        const candidate = path.join(laragonMysqlRoot, ver, "bin", "mysqldump.exe");
        if (fs.existsSync(candidate)) {
          return `"${candidate}"`;
        }
      }
    } catch {}
  }

  // 2. Outros caminhos comuns
  const commonWindowsPaths = [
    "C:\\xampp\\mysql\\bin\\mysqldump.exe",
    "C:\\wamp64\\bin\\mysql\\mysql8.0.31\\bin\\mysqldump.exe",
    "C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqldump.exe",
    "C:\\Program Files\\MySQL\\MySQL Server 8.4\\bin\\mysqldump.exe",
    "C:\\Program Files\\MySQL\\MySQL Server 9.0\\bin\\mysqldump.exe",
    "C:\\Program Files (x86)\\MySQL\\MySQL Server 5.7\\bin\\mysqldump.exe",
  ];

  for (const candidate of commonWindowsPaths) {
    if (fs.existsSync(candidate)) {
      return `"${candidate}"`;
    }
  }

  return "mysqldump";
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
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
        fs.unlinkSync(path.join(BACKUP_DIR, item.name));
        console.log(`[BACKUP] Backup antigo removido: ${item.name}`);
      }
    }
  } catch (err) {
    console.error("[BACKUP] Erro na rotação de backups:", err);
  }
}

function createBackup() {
  ensureDir(BACKUP_DIR);

  const dbConfig = parseDbUrl(DATABASE_URL);
  if (!dbConfig) {
    console.error("[BACKUP ERRO] Formato da DATABASE_URL inválido.");
    process.exit(1);
  }

  const mysqldumpBin = findMysqldumpBinary();
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupFileName = `backup-${dbConfig.database}-${timestamp}.sql`;
  const backupFilePath = path.join(BACKUP_DIR, backupFileName);

  const passArg = dbConfig.password ? `-p"${dbConfig.password}"` : "";
  const command = `${mysqldumpBin} -h ${dbConfig.host} -P ${dbConfig.port} -u ${dbConfig.user} ${passArg} ${dbConfig.database} > "${backupFilePath}"`;

  console.log(`[BACKUP] Iniciando backup do banco '${dbConfig.database}'...`);
  console.log(`[BACKUP] Binário: ${mysqldumpBin}`);

  exec(command, (error) => {
    if (error) {
      console.error(`\n[BACKUP ERRO] Falha ao executar mysqldump: ${error.message}`);
      return;
    }

    if (fs.existsSync(backupFilePath)) {
      const stat = fs.statSync(backupFilePath);
      console.log(`\n✅ [BACKUP SUCESSO] Backup gerado com sucesso!`);
      console.log(`   📁 Arquivo: ${backupFilePath}`);
      console.log(`   📊 Tamanho: ${(stat.size / 1024).toFixed(2)} KB\n`);

      rotateBackups();
    }
  });
}

createBackup();
