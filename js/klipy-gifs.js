const $gif=id=>document.getElementById(id);
const modal=$gif("klipy-gif-modal");
let context="chat",page=1,query="",busy=false,debounce=null;
function openPicker(next){context=next;page=1;query="";$gif("klipy-gif-search").value="";$gif("klipy-gif-title").textContent=next==="chat"?"GIF in chat sturen":next==="avatar"?"GIF als profielfoto":"GIF als banner";modal.classList.remove("hidden");document.body.classList.add("klipy-picker-open");load(true);setTimeout(()=>$gif("klipy-gif-search").focus(),40);}
function closePicker(){modal.classList.add("hidden");document.body.classList.remove("klipy-picker-open");}
async function load(reset=false){
 if(busy)return;if(reset){page=1;$gif("klipy-gif-results").replaceChildren();}
 busy=true;$gif("klipy-gif-status").textContent="GIFs laden...";
 try{
  const {data,error}=await window.ARCHIVE_SUPABASE.functions.invoke("klipy-gifs",{body:{query,page}});
  if(error)throw error;if(data?.error)throw new Error(data.error);
  const items=data?.data?.data||data?.data?.results||data?.results||data?.data||[];
  const results=Array.isArray(items)?items:[];
  $gif("klipy-gif-status").textContent=results.length?results.length+" GIFs":(page===1?"Geen GIFs gevonden.":"");
  for(const item of results){
   if(item?.type==="ad")continue;
   const media=item?.media||item?.files||item?.variants||{};
   const url=[item?.url,item?.gif_url,media?.gif?.url,media?.gif?.[0]?.url,media?.original?.url,media?.original?.[0]?.url,media?.mediumgif?.url,media?.mediumgif?.[0]?.url,media?.tinygif?.url,media?.tinygif?.[0]?.url,item?.images?.original?.url].find(v=>typeof v==="string"&&/^https:\/\//i.test(v));
   if(!url)continue;
   const preview=[media?.small?.url,media?.preview?.url,media?.tinygif?.url,media?.tinygif?.[0]?.url,url].find(v=>typeof v==="string"&&/^https:\/\//i.test(v));
   const button=document.createElement("button");button.type="button";button.className="klipy-gif-item";button.setAttribute("aria-label","GIF kiezen");
   const img=document.createElement("img");img.src=preview;img.alt=item?.title||"GIF";img.loading="lazy";button.append(img);button.addEventListener("click",()=>selectGif(url));$gif("klipy-gif-results").append(button);
  }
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
 }else window.dispatchEvent(new CustomEvent("archive:klipy-selected",{detail:{context,url}}));
 closePicker();
}
$gif("chat-gif-open").addEventListener("click",()=>openPicker("chat"));
$gif("avatar-gif-open").addEventListener("click",()=>openPicker("avatar"));
$gif("banner-gif-open").addEventListener("click",()=>openPicker("banner"));
$gif("klipy-gif-close").addEventListener("click",closePicker);
modal.addEventListener("click",e=>{if(e.target===modal)closePicker();});
$gif("klipy-gif-search").addEventListener("input",()=>{clearTimeout(debounce);debounce=setTimeout(()=>{query=$gif("klipy-gif-search").value.trim();load(true);},350);});
$gif("klipy-gif-trending").addEventListener("click",()=>{query="";$gif("klipy-gif-search").value="";load(true);});
$gif("klipy-gif-results").addEventListener("scroll",e=>{const el=e.currentTarget;if(el.scrollTop+el.clientHeight>=el.scrollHeight-250)load(false);});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!modal.classList.contains("hidden"))closePicker();});
