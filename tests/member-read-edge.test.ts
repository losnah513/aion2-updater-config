import {handle} from "../supabase/functions/kinojo-member-read/handler.ts";
function assert(v:unknown, where:string){if(!v) throw Error(where);}
const url="https://fixture.invalid";
const sessionToken="kws_"+crypto.randomUUID()+crypto.randomUUID();
const req=(body:unknown)=>new Request(url,{method:"POST",headers:{"Content-Type":"application/json",origin:"https://kinojo.info"},body:JSON.stringify(body)});
Deno.test("member gateway verifies identity before reads and signs only approved profile objects", async()=>{
  const old=globalThis.fetch;
  Deno.env.set("SUPABASE_URL",url);
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY",crypto.randomUUID());
  const path="characters/42/"+"a".repeat(32)+".png";
  const bucket="kinojo-member-profile";
  const img=url+"/storage/v1/object/public/"+bucket+"/"+path;
  const operation="kinojo_web_get_my_hof_ranking_v329";
  const body={operation,sessionToken,params:{}};
  const calls:string[]=[];
  let sqlError="",level=-1,outage=false,sign=true;
  globalThis.fetch=async(input,init)=>{
    const endpoint=String(input).split("/").pop()!;
    calls.push(endpoint);
    const payload=JSON.parse(String(init?.body));
    if(endpoint==="kinojo_web_session_validate_v320"){
      if(outage)throw Error("offline");
      return Response.json({ok:level>=0 && payload.p_session_token===sessionToken && payload.p_touch===false,profile:{id:42,level}});
    }
    if(endpoint===operation && sqlError)return Response.json({code:sqlError,message:'private'},{status:500});
    if(endpoint===operation && payload.p_credential===sessionToken)
      return Response.json({rows:[{img,copy:img,foreign:img.replace("fixture","other"),note:"see "+img}]});
    if(endpoint===bucket && sign && payload.expiresIn===300 && JSON.stringify(payload.paths)===JSON.stringify([path]))
      return Response.json([{path,signedURL:"/object/sign/"+bucket+"/"+path+"?token=fixture"}]);
    return new Response(null,{status:503});
  };
  try{
    for(const [v,status] of [[{},401],[{...body,operation:"constructor"},400],[{...body,params:{p_credential:sessionToken}},400],[{...body,operation:"kinojo_admin_member_create_264"},400]])
      assert((await handle(req(v))).status===status,"bad request");
    assert(!calls.length,"preflight");
    for(const [n,status] of [[-1,401],[0,403],[1,503]]){
      level=n; outage=n===1;
      assert((await handle(req(body))).status===status,"session "+status);
    }
    assert(calls.length===3 && calls.every(c=>c.endsWith("validate_v320")),"premature read");
    outage=false;
    const res=await handle(req(body));
    const row=(await res.json()).rows[0];
    assert(res.headers.get("cache-control")?.includes("no-store"),"response cache");
    assert(row.img.includes("/sign/") && row.img===row.copy && !row.foreign && row.note==="see "+img,"signed image");
    for(const code of ['57014','55P03','42501']){
      sqlError=code;
      const failure=await handle(req(body));
      const detail=await failure.json();
      assert(failure.status===500 && detail.code===(code==='42501'?'MEMBER_READ_FAILED':code) && !detail.message,'safe retry status');
    }
    sqlError='';
    sign=false;
    assert((await (await handle(req(body))).json()).rows[0].img==="","fail closed");
  }finally{globalThis.fetch=old;}
});
Deno.test("sanctuary and profile reject anonymous requests before any network access",async()=>{
  const serve=Deno.serve, old=globalThis.fetch;
  let handler:any,count=0;
  globalThis.fetch=async()=>{count++;throw Error("unexpected fetch");};
  Deno.serve=((fn:any)=>{handler=fn;}) as any;
  try{
    await import("../supabase/functions/sanctuary-management/index.ts");
    for(const action of ["bootstrap","month","revision"])assert((await handler(req({action}))).status===401,action);
    assert(count===0,"anonymous sanctuary read");
    globalThis.fetch=async endpoint=>{
      if(!String(endpoint).endsWith('session_validate_v320'))count++;
      return Response.json({ok:true,profile:{id:1,level:0}});
    };
    for(const action of ["bootstrap","month","revision"])assert((await handler(req({action,sessionToken}))).status===403,action);
    globalThis.fetch=async()=>{count++;throw Error("unexpected profile fetch");};
    await import("../supabase/functions/kinojo-member-profile/index.ts");
    assert((await handler(req({action:"characters"}))).status===401,"profile");
    assert(count===0,"network");
  }finally{Deno.serve=serve;globalThis.fetch=old;}
});
