// Same-origin gateway. Set these environment variables only after launch approval.
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  const {PROFILE_ENABLED,APPS_SCRIPT_URL,PROFILE_SECRET,PRIVACY_NOTICE,NOTICE_VERSION}=process.env;
  const enabled=PROFILE_ENABLED==='yes' && Boolean(PROFILE_SECRET?.length>=32 && PRIVACY_NOTICE && NOTICE_VERSION && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(APPS_SCRIPT_URL||''));
  if(req.method==='GET')return res.status(200).json({enabled,notice:enabled?PRIVACY_NOTICE:''});
  if(!enabled)return res.status(503).json({ok:false});
  if(req.method!=='POST')return res.status(405).end();
  if(req.headers.origin!=='https://'+req.headers.host || !req.headers['content-type']?.startsWith('application/json'))return res.status(403).end();
  try{
    const data=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!data || JSON.stringify(data).length>5000)return res.status(400).end();
    const upstream=await fetch(APPS_SCRIPT_URL,{method:'POST',body:JSON.stringify({secret:PROFILE_SECRET,notice:NOTICE_VERSION,data}),signal:AbortSignal.timeout(22000)});
    const result=await upstream.json();
    if(!upstream.ok||result.ok!==true)return res.status(502).json({ok:false});
    return res.status(200).json({ok:true,emailStatus:result.emailStatus,choice:result.choice});
  }catch{return res.status(503).json({ok:false});}
}
