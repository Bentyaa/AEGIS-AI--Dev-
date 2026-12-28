import { cpSync, existsSync, mkdirSync } from "node:fs";
const src = process.env.AEGIS_PG_DIR ?? "./data/pglite";
const stamp = new Date().toISOString().replace(/[:.]/g,"-");
const dst = process.env.AEGIS_BACKUP_DIR ?? `./backups/pglite-${stamp}`;
if(!existsSync(src)){console.error("Sumber tidak ada:",src);process.exit(1);}
mkdirSync(dst,{recursive:true}); cpSync(src,dst,{recursive:true});
console.log("Backup selesai (API harus berhenti dulu):",dst);
