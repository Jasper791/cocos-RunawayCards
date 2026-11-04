const fs=require('fs'),path=require('path');
const target=['585a173xR5Dtrm02qR+R1wc','fd9cei7RbJAlIi0nUgneaxh','8e46c0jqJVBrJ7Jg3Lkzxzx','f293d2ZyO9MnotdDZQBFYMh','529c6eYf91GTrmAnY593uqa'];
function walk(d){let r=[];for(const f of fs.readdirSync(d)){const p=path.join(d,f);const s=fs.statSync(p);if(s.isDirectory())r=r.concat(walk(p));else if(f.endsWith('.js.meta'))r.push(p);}return r;}
const metas=walk('assets');
console.log('Total .js.meta files:',metas.length);
let found=0;
for(const mp of metas){
  try{
    const j=JSON.parse(fs.readFileSync(mp,'utf8'));
    if(!j.uuid)continue;
    const hex=j.uuid.replace(/-/g,'');
    const b64=Buffer.from(hex,'hex').toString('base64');
    const name=path.basename(mp).replace('.meta','');
    const match=target.includes(b64);
    if(match){
      console.log('MATCH:',name,'->',b64,'uuid:',j.uuid);
      found++;
    }
  }catch(e){}
}
console.log('Found',found,'of',target.length);
console.log('=== ALL componentIds ===');
for(const mp of metas){
  const j=JSON.parse(fs.readFileSync(mp,'utf8'));
  const hex=j.uuid.replace(/-/g,'');
  const b64=Buffer.from(hex,'hex').toString('base64');
  const name=path.basename(mp).replace('.meta','');
  console.log(b64.padEnd(32), name, 'uuid:', j.uuid);
}
