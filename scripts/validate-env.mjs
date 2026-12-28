const required = ["DISCORD_CLIENT_ID","DISCORD_DEV_GUILD_ID"];
const warn = ["DISCORD_TOKEN","OPENAI_API_KEY","AEGIS_API_KEY","DISCORD_CLIENT_SECRET","AEGIS_ADMIN_DISCORD_IDS","AEGIS_SESSION_SECRET"];
let fail=false;
for (const k of required) if(!process.env[k]){console.error("MISSING",k);fail=true;}
for (const k of warn) if(!process.env[k]) console.warn("WARN belum di-set:",k);
if (process.env.DATABASE_URL && !/^postgres(ql)?:\/\//.test(process.env.DATABASE_URL)){console.error("DATABASE_URL harus postgresql://");fail=true;}
console.log(fail?"ENV INVALID":"ENV OK (nilai tidak dicetak)");
process.exit(fail?1:0);
