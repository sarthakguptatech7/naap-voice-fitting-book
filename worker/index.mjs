// The build inserts both backend modules and the public asset table in one ESM module.
// No configuration or private files enter the asset table.
export default {
  async fetch(request, env) {
    const {pathname}=new URL(request.url);
    if(pathname==='/api/interpret') {
      return fitApi(request,{key:env.OPENROUTER_API_KEY,reserve:env.DB && fitBudget(env.DB)});
    }
    if(pathname==='/api/speech') {
      return speechApi(request,{key:env.SARVAM_API_KEY,elevenKey:env.ELEVENLABS_API_KEY,reserve:env.DB && hostedBudget(env.DB)});
    }
    if(!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405});
    if(pathname==='/health') return Response.json({status:'ok',app:'Naap'});
    const path=publicPage(new URL(request.url));
    if(!Object.hasOwn(ASSETS,path)) return new Response('Not found',{status:404});
    const [mime,text,bytes]=ASSETS[path];
    const headers={
      'Content-Type':mime,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff',
      'Permissions-Policy':'camera=(), geolocation=(), microphone=(self)',
      'Referrer-Policy':'same-origin'
    };
    if (path==='/naap-whatsapp.mjs') {
      headers['Content-Disposition']='attachment; filename="naap-whatsapp.mjs"';
      headers['Content-Type']='application/octet-stream';
    }
    const head=request.method==='HEAD';
    if(!bytes) return new Response(head?null:text,{headers});
    // Decode only the requested part of each binary asset.
    headers['Accept-Ranges']='bytes';
    const range=request.headers.get('range')?.match(/^bytes=(\d*)-(\d*)$/);
    let start=0,end=bytes-1;
    if(range) {
      start=range[1]?Number(range[1]):Math.max(0,bytes-Number(range[2]));
      if(range[1]&&range[2]) end=Math.min(end,Number(range[2]));
      if(start>end) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes}});
      headers['Content-Range']='bytes '+start+'-'+end+'/'+bytes;
    }
    const chunk=Math.floor(start/3);
    const buf=head?null:Uint8Array.from(atob(text.slice(chunk*4,Math.ceil((end+1)/3)*4))
      .slice(start-3*chunk,end+1-3*chunk),c=>c.charCodeAt(0));
    return new Response(buf,{status:range?206:200,headers});
  }
};
