'use strict';
// Local-only browser fixture. No real credentials or remote member data.
module.exports=async(page,base)=>{
 const origin=new URL(base).origin;
 if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw Error('Roster fixture requires local origin');
 const token='kws_'+require('node:crypto').randomBytes(32).toString('hex');
 await page.addInitScript(({origin,token})=>{
  if(location.origin!==origin)return;
  localStorage.setItem('kinojo_auth_schema_version','supabase-passkey-v6-session-only-329-20260818');
  localStorage.setItem('kinojo_login_session_v1',JSON.stringify({token,serverSession:true,lastActivityAt:Date.now()}));
 },{origin,token});
 await page.route('**/functions/v1/kinojo-member-auth',r=>{
   const b=r.request().postDataJSON();
   if(b.sessionToken!==token)return r.abort();
   return r.fulfill({json:{ok:true,session:{token,serverSession:true},profile:{id:1,mainCharacter:'Fixture',level:1,role:'MEMBER'}}});
 });
};
