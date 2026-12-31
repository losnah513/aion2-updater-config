// Only sign references from trusted, authorized server responses, never a client-supplied path.
type Connection = {url:string;key:string};
const bucket = 'kinojo-member-profile';
const prefix = '/storage/v1/object/public/' + bucket + '/';
export async function memberImages<T>(data:T, config:()=>Connection):Promise<T> {
  const refs = new Map<string, ((value:string)=>void)[]>();
  function visit(value:unknown) {
    if (!value || typeof value !== 'object') return;
    for (const [key,child] of Object.entries(value)) {
      if (typeof child !== 'string') {visit(child);continue;}
      if (!child.includes(prefix) || !(child.startsWith(prefix) || /^https?:\/\/[^\s]+$/i.test(child))) continue;
      const target = value as Record<string,unknown>;
      target[key] = '';
      const {url} = config();
      let path:string;
      try {
        const ref = new URL(child,url);
        if (ref.origin !== new URL(url).origin || !ref.pathname.startsWith(prefix)) continue;
        path = decodeURIComponent(ref.pathname.slice(prefix.length));
      } catch {continue;}
      if (!path || /[\\?#\x00-\x1f]/.test(path) || path.split('/').some(s=>!s||s==='.'||s==='..')) continue;
      if (!/^characters\/\d+\/[a-f0-9]{32}\.(?:webp|png|jpg)$/.test(path)) continue;
      if (!refs.has(path)) refs.set(path,[]);
      refs.get(path)!.push(s=>{target[key]=s;});
    }
  }
  visit(data);
  if (!refs.size) return data;
  const {url,key} = config();
  const paths = [...refs.keys()];
  for (let start=0;start<paths.length;start+=100) {
    try {
      const res = await fetch(url+'/storage/v1/object/sign/'+bucket,{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(4000),
        headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json'},
        body:JSON.stringify({expiresIn:300,paths:paths.slice(start,start+100)})
      });
      if (!res.ok) continue;
      for (const row of await res.json()) {
        const signed = row.signedURL || row.signedUrl;
        if (typeof signed !== 'string' || !signed.startsWith('/object/sign/'+bucket+'/')) continue;
        refs.get(row.path)?.forEach(set=>set(url+'/storage/v1'+signed));
      }
    } catch { /* Image failure must never fall back to the public URL. */ }
  }
  return data;
}
