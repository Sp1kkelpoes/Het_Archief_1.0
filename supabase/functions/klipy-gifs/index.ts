import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const corsHeaders = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async (req: Request) => {
  if(req.method==="OPTIONS") return new Response("ok",{headers:corsHeaders});
  if(req.method!=="POST") return Response.json({error:"Method not allowed"},{status:405,headers:corsHeaders});
  try {
    const {query="",page=1}=await req.json();
    const search=String(query).trim().slice(0,100);
    const pageNumber=Math.max(1,Math.min(20,Number(page)||1));
    const key=Deno.env.get("ARCHIVE_API_KEY");
    if(!key) return Response.json({error:"ARCHIVE_API_KEY ontbreekt bij Supabase Edge Function Secrets."},{status:503,headers:corsHeaders});
    const endpoint=search?`https://api.klipy.com/api/v1/${encodeURIComponent(key)}/gifs/search`:`https://api.klipy.com/api/v1/${encodeURIComponent(key)}/gifs/trending`;
    const url=new URL(endpoint);
    url.searchParams.set("page",String(pageNumber));url.searchParams.set("per_page","24");url.searchParams.set("locale","nl");url.searchParams.set("content_filter","high");url.searchParams.set("format_filter","gif");url.searchParams.set("customer_id","het-archief");
    if(search)url.searchParams.set("q",search);
    const upstream=await fetch(url.toString(),{headers:{Accept:"application/json"}});
    return new Response(await upstream.text(),{status:upstream.status,headers:{...corsHeaders,"Content-Type":upstream.headers.get("Content-Type")||"application/json","Cache-Control":"no-store"}});
  } catch(error) {
    // Fetch errors contain the request URL, and that URL holds the API key: never pass them on.
    console.error("klipy-gifs:",error instanceof Error?error.name:"unknown error");
    return Response.json({error:"GIF zoeken is mislukt."},{status:400,headers:corsHeaders});
  }
});