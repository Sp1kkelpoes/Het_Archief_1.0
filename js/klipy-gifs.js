const $gif=id=>document.getElementById(id);
const modal=$gif("klipy-gif-modal");
let context="chat",page=1,query="",busy=false,debounce=null,activeMusicPath=null;
function openPicker(next,extra={}){context=next;activeMusicPath=extra.path||null;page=1;query="";$gif("klipy-gif-search").value="";$gif("klipy-gif-title").textContent=next==="chat"?"GIF in chat sturen":next==="avatar"?"GIF als profielfoto":next==="music-cover"?"GIF als muziekcover":next==="club"?"GIF voor je club":"GIF als banner";modal.classList.remove("hidden");document.body.classList.add("klipy-picker-open");load(true);setTimeout(()=>$gif("klipy-gif-search").focus(),40);}
function closePicker(){modal.classList.add("hidden");document.body.classList.remove("klipy-picker-open");}
function mediaUrl(value){
 if(Array.isArray(value))return mediaUrl(value[0]);
 if(typeof value==="string")return /^https:\/\//i.test(value)?value:null;
 const url=value?.url||value?.src;
 return typeof url==="string"&&/^https:\/\//i.test(url)?url:null;
}
function extractGifItems(payload){
 const pending=[payload],seen=new Set();
 while(pending.length){
  const value=pending.shift();
  if(!value||typeof value!=="object"||seen.has(value))continue;
  seen.add(value);
  if(Array.isArray(value)){
   if(value.some(item=>item&&typeof item==="object"&&(item.file||item.media_formats||item.mediaFormats||item.media||item.files||item.gif_url)))return value;
   pending.push(...value);
  }else{
   pending.push(...Object.values(value));
  }
 }
 return [];
}
async function load(reset=false){
 if(busy)return;
 if(reset){page=1;$gif("klipy-gif-results").replaceChildren();}
 busy=true;$gif("klipy-gif-status").textContent="GIFs laden...";
 try{
  const {data,error}=await window.ARCHIVE_SUPABASE.functions.invoke("klipy-gifs",{body:{query,page}});
  if(error)throw error;
  if(data?.result===false||data?.error||data?.message&&data?.data==null)throw new Error(data?.error||data?.message||"KLIPY kon geen GIFs leveren.");
  const results=extractGifItems(data);
  let shown=0;
  for(const item of results){
   const formats=item?.media_formats||item?.mediaFormats||{};
   const legacy=item?.media||item?.files||item?.variants||{};
   const klipyFile=item?.file||{};
   const url=[
    klipyFile?.md?.gif,klipyFile?.hd?.gif,klipyFile?.sm?.gif,klipyFile?.xs?.gif,
    formats?.gif,formats?.mediumgif,formats?.tinygif,formats?.nanogif,formats?.original,
    legacy?.gif?.url,legacy?.gif?.[0]?.url,legacy?.original?.url,legacy?.original?.[0]?.url,
    legacy?.mediumgif?.url,legacy?.mediumgif?.[0]?.url,item?.gif_url,item?.gif,item?.url
   ].map(mediaUrl).find(Boolean);
   if(!url)continue;
   const preview=[
    klipyFile?.xs?.gif,klipyFile?.sm?.gif,klipyFile?.md?.gif,
    formats?.preview,formats?.tinygif,formats?.nanogif,
    legacy?.small?.url,legacy?.preview?.url,legacy?.tinygif?.url,legacy?.tinygif?.[0]?.url,url
   ].map(mediaUrl).find(Boolean)||url;
   const button=document.createElement("button");button.type="button";button.className="klipy-gif-item";button.setAttribute("aria-label","GIF kiezen");
   const img=document.createElement("img");img.src=preview;img.alt=item?.title||item?.content_description||"GIF";img.loading="lazy";
   img.onerror=()=>{if(img.src!==url)img.src=url;};
   button.append(img);button.addEventListener("click",()=>selectGif(url));$gif("klipy-gif-results").append(button);shown++;
  }
  $gif("klipy-gif-status").textContent=shown?shown+" GIFs geladen":(page===1?"Geen bruikbare GIFs ontvangen.":"Geen GIFs meer.");
  if(results.length)page++;
 }catch(error){console.error("KLIPY:",error);$gif("klipy-gif-status").textContent=error?.message||"GIFs laden is mislukt.";}
 finally{busy=false;}
}
async function selectGif(url){
 if(!url||!/^https:\/\//i.test(url))return;
 if(context==="chat"){
  const client=window.ARCHIVE_SUPABASE;const {data:{user}}=await client.auth.getUser();if(!user)return;
  const {data:muteUntil,error:muteError}=await client.rpc("archive_get_my_chat_mute");
  if(!muteError&&muteUntil&&new Date(muteUntil)>new Date()){window.dispatchEvent(new CustomEvent("archive:klipy-error",{detail:"Je bent tijdelijk gemute."}));return;}
  const {error}=await client.from("messages").insert({user_id:user.id,content:"",image_url:url,reply_to_message_id:null});
  if(error){window.dispatchEvent(new CustomEvent("archive:klipy-error",{detail:error.message}));return;}
  window.dispatchEvent(new CustomEvent("archive:klipy-sent"));
 }else window.dispatchEvent(new CustomEvent("archive:klipy-selected",{detail:{context,url,path:context==="music-cover"?activeMusicPath:null}}));
 closePicker();
}
$gif("chat-gif-open").addEventListener("click",()=>openPicker("chat"));
window.addEventListener("archive:klipy-open",event=>{const detail=event.detail||{};if(detail.context==="music-cover"&&detail.path)openPicker("music-cover",detail);if(detail.context==="club")openPicker("club");});
$gif("avatar-gif-open").addEventListener("click",()=>openPicker("avatar"));
$gif("banner-gif-open").addEventListener("click",()=>openPicker("banner"));
$gif("klipy-gif-close").addEventListener("click",closePicker);
modal.addEventListener("click",e=>{if(e.target===modal)closePicker();});
$gif("klipy-gif-search").addEventListener("input",()=>{clearTimeout(debounce);debounce=setTimeout(()=>{query=$gif("klipy-gif-search").value.trim();load(true);},350);});
$gif("klipy-gif-trending").addEventListener("click",()=>{query="";$gif("klipy-gif-search").value="";load(true);});
$gif("klipy-gif-results").addEventListener("scroll",e=>{const el=e.currentTarget;if(el.scrollTop+el.clientHeight>=el.scrollHeight-250)load(false);});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!modal.classList.contains("hidden"))closePicker();});
