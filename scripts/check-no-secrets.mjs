import{readFileSync,readdirSync,statSync}from'node:fs';import{join}from'node:path';
const bad=/(sk-[A-Za-z0-9]{20,}|[MN][A-Za-z0-9]{23,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{27,})/;let fail=0;
function walk(d){for(const e of readdirSync(d)){if(['node_modules','dist','.git'].includes(e))continue;const p=join(d,e);if(statSync(p).isDirectory())walk(p);else if(/\.(ts|js|mjs|json|md)$/.test(e)&&bad.test(readFileSync(p,'utf8'))){console.error('possible secret in',p);fail=1}}}
walk('.');process.exit(fail);
