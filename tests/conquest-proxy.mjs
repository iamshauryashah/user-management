import assert from 'node:assert/strict';
import {handleConquest} from '../src/conquest.ts';
const originalFetch=globalThis.fetch;let seen;
globalThis.fetch=async(url,options)=>{seen={url,options};return Response.json({worlds:[{code:'BTLR7XQ9',name:'The Battle'}]});};
const request=(path='',method='GET',body)=>new Request('https://auth.shauryaswebsites.com/api/conquest/worlds'+path,{method,headers:{Cookie:'session=account-only-at-auth',Authorization:'Bearer forged','X-Verified-Account':'forged','Content-Type':'application/json','If-None-Match':'12'},body:body?JSON.stringify(body):undefined});
try{
 const response=await handleConquest(request(),async()=>({user:{id:'alice'}}));assert.equal(response.status,200);assert.equal((await response.json()).worlds[0].name,'The Battle');
 assert.equal(seen.url,'https://conquest.shauryaswebsites.com/api/account/worlds');assert.equal(seen.options.headers.get('Cookie'),'session=account-only-at-auth');assert.equal(seen.options.headers.get('Authorization'),null);assert.equal(seen.options.headers.get('X-Verified-Account'),null);assert.equal(seen.options.headers.get('If-None-Match'),'12');
 seen=null;assert.equal((await handleConquest(request(),async()=>null)).status,401);assert.equal(seen,null);
 assert.equal((await handleConquest(request('/../../admin'),async()=>true)).status,404);
 assert.equal((await handleConquest(request('/BTLR7XQ9/action','POST',{action:'ready'}),async()=>true)).status,200);assert.equal(seen.url,'https://conquest.shauryaswebsites.com/api/worlds/BTLR7XQ9/action');assert.deepEqual(JSON.parse(new TextDecoder().decode(seen.options.body)),{action:'ready'});
 assert.equal((await handleConquest(request('/BTLR7XQ9/action','POST',{payload:'x'.repeat(9000)}),async()=>true)).status,413);
 globalThis.fetch=async()=>Response.json({error:'Please log in again.'},{status:401});const expired=await handleConquest(request(),async()=>true);assert.equal(expired.status,401);assert.equal((await expired.json()).error,'Please log in again.');
 globalThis.fetch=async()=>new Response(null,{status:304});assert.equal((await handleConquest(request('/BTLR7XQ9'),async()=>true)).status,304);
 const bound=await handleConquest(request(),async()=>true,{fetch:async(url,options)=>{assert.equal(url,'https://conquest.shauryaswebsites.com/api/account/worlds');assert.equal(options.headers.get('Cookie'),'session=account-only-at-auth');return Response.json({worlds:[]});}});assert.equal(bound.status,200);
 globalThis.fetch=async()=>{throw Error('network')};assert.equal((await handleConquest(request(),async()=>true)).status,503);
 console.log('PASS: auth-origin session forwarding, world listing/orders, no spoofed headers, fixed destination/routes, login expiry, body limits, 304 and upstream errors.');
}finally{globalThis.fetch=originalFetch;}
