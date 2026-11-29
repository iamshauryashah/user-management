import { applicationIdentity, type PlatformSession } from "./application-access.ts";
// Keep game access on the same authenticated origin as the shared login widget.
// The destination and routes are fixed; callers cannot proxy arbitrary requests.
export async function handleConquest(request: Request, getSession: () => Promise<PlatformSession>, service?: Fetcher): Promise<Response> {
  const json=(data:unknown,status:number)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  const path=new URL(request.url).pathname.slice('/api/conquest'.length);
  const listing=path==='/worlds';
  const world=/^\/worlds\/[A-HJ-NP-Z2-9]{8}(?:\/(create|join|action))?$/.exec(path);
  if(!listing&&!world)return json({error:'Endpoint not found.'},404);
  const method=listing||!world?.[1]?'GET':'POST';
  if(request.method!==method)return json({error:'Method not allowed.'},405);
  const headers=await applicationIdentity(getSession);
  if(!headers)return json({error:'Please log in again to load your saved games.'},401);
  if(!service)return json({error:'Saved games service is not configured.'},503);
  const revision=request.headers.get('If-None-Match');if(revision)headers.set('If-None-Match',revision);
  let body:Uint8Array<ArrayBuffer>|undefined;
  if(method==='POST'){
    if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return json({error:'JSON required.'},415);
    const reader=request.body?.getReader(),chunks:Uint8Array[]=[];let size=0;
    if(reader)while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();return json({error:'Order too large.'},413);}chunks.push(value);}
    body=new Uint8Array(size);let offset=0;for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.byteLength;}
    headers.set('Content-Type','application/json');
  }
  try{
    const send=service.fetch.bind(service);
    const response=await send('https://conquest.shauryaswebsites.com/api/'+(listing?'account/worlds':path.slice(1)),{method,headers,body,redirect:'manual',signal:AbortSignal.timeout(10000)});
    const resultHeaders=new Headers({'Cache-Control':'no-store','Content-Type':'application/json','X-Content-Type-Options':'nosniff'});
    return new Response(response.body,{status:response.status,headers:resultHeaders});
  }catch{return json({error:'Saved games could not be reached. Please try again.'},503);}
}
