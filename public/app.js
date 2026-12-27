(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const state = { query: "India", page: 1, total: 0, loading: false, savedOnly: false, articles: [], saved: new Map(), requestId: 0 };
  const categories = [...document.querySelectorAll(".category-link")];
  let toastTimer;
  try {
    const stored = JSON.parse(localStorage.getItem("webgazette-saved") || "[]");
    if (Array.isArray(stored)) stored.forEach(article => { if (article && typeof article.url === "string") state.saved.set(articleKey(article), article); });
  } catch {}
  function articleKey(article) { return article.url || [article.title, article.publishedAt].join("|"); }
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  const cleanUrl = (value) => { try { const url = new URL(value); return ["https:","http:"].includes(url.protocol) ? url.href : ""; } catch { return ""; } };
  const formatDate = (value) => { if (!value) return "Recently"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "Recently" : new Intl.DateTimeFormat(undefined,{month:"short",day:"numeric",year:date.getFullYear()!==new Date().getFullYear()?"numeric":undefined}).format(date); };
  const sourceName = (article) => article.source?.name || (() => { try { return new URL(article.url).hostname.replace(/^www\./,""); } catch { return "News desk"; } })();
  const notify = (text) => { const el=$("#toast");el.textContent=text;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),1900); };
  const updateSavedCount = () => { $("#saved-count").textContent=String(state.saved.size);try{localStorage.setItem("webgazette-saved",JSON.stringify([...state.saved.values()]));}catch{} };
  const setStatus = (text, type="loading") => { const panel=$("#status-panel");panel.className="status-panel"+(type==="error"?" error":"");panel.hidden=false;panel.replaceChildren();if(type==="loading"){const spinner=document.createElement("div");spinner.className="loader";panel.append(spinner);}const p=document.createElement("p");p.textContent=text;panel.append(p);if(type==="error"){const button=document.createElement("button");button.className="retry-button";button.textContent="Try again";button.addEventListener("click",()=>loadNews(false));panel.append(button);} };
  const cardMarkup = (article,index) => {
    const key=articleKey(article),url=cleanUrl(article.url),image=cleanUrl(article.urlToImage),saved=state.saved.has(key),featured=index===0&&!state.savedOnly;
    const title=escapeHtml(article.title||"Untitled story"),source=escapeHtml(sourceName(article)),date=escapeHtml(formatDate(article.publishedAt)),description=escapeHtml(article.description||article.content||"");
    const imageMarkup=image
      ? '<div class="article-image-wrap"><img class="article-image" src="'+escapeHtml(image)+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\';this.nextElementSibling.hidden=false"><div class="image-placeholder" hidden><span>WG</span></div></div>'
      : '<div class="article-image-wrap"><div class="image-placeholder"><span>WG</span></div></div>';
    return '<article class="article-card'+(featured?" featured":"")+'">'+imageMarkup+'<div class="article-content"><div class="article-meta"><span class="article-source">'+source+'</span><span class="meta-separator"></span><time>'+date+'</time></div><h3 class="article-title">'+(url?'<a href="'+escapeHtml(url)+'" target="_blank" rel="noopener noreferrer">'+title+'</a>':title)+'</h3>'+(description?'<p class="article-description">'+description+'</p>':"")+'<div class="article-footer">'+(url?'<a class="read-link" href="'+escapeHtml(url)+'" target="_blank" rel="noopener noreferrer">READ THE STORY ↗</a>':'<span class="read-link">SOURCE LINK UNAVAILABLE</span>')+'<button class="save-button'+(saved?" saved":"")+'" type="button" data-save="'+escapeHtml(encodeURIComponent(key))+'" aria-label="'+(saved?"Remove saved story":"Save story")+'" title="'+(saved?"Remove saved story":"Save story")+'">'+(saved?"♥":"♡")+'</button></div></div></article>';
  };
  const render = () => {
    const list=state.savedOnly?[...state.saved.values()]:state.articles;
    $("#news-grid").innerHTML=list.map(cardMarkup).join("");
    $("#status-panel").hidden=list.length>0;
    if(!list.length){setStatus(state.savedOnly?"You haven't saved any stories yet. Tap the heart on an article to keep it here.":"No stories found for this search. Try another topic.","empty");$("#status-panel").hidden=false;}
    $("#load-more").hidden=state.savedOnly||state.articles.length===0||state.articles.length>=state.total||state.page>=100;
    $("#result-count").textContent=state.savedOnly?list.length+" saved stories":(state.total?state.total.toLocaleString()+" stories found":"No results yet");
    $("#feed-title").innerHTML=state.savedOnly?'Your reading list <span class="heading-period">.</span>':escapeHtml(state.query)+' <span class="heading-period">.</span>';
    $("#feed-eyebrow").textContent=state.savedOnly?"BOOKMARKED FOR LATER":"LATEST FROM THE NEWSROOM";
  };
  async function loadNews(append=false){
    if(state.loading)return;
    state.loading=true;const requestId=++state.requestId;
    if(!append){state.articles=[];$("#news-grid").replaceChildren();setStatus("Gathering the latest headlines…");}
    $("#load-more").disabled=true;$("#page-progress").style.width="35%";
    try{
      const response=await fetch("/api?"+new URLSearchParams({q:state.query,page:String(state.page)}),{headers:{Accept:"application/json"}});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||"The news service could not be reached.");
      if(requestId!==state.requestId)return;
      const incoming=Array.isArray(data.articles)?data.articles:[];
      const seen=new Set(state.articles.map(articleKey));
      state.articles=append?state.articles.concat(incoming.filter(a=>!seen.has(articleKey(a)))):incoming;
      state.total=Number(data.totalResults)||0;
      state.articles=state.articles.slice(0,120);
      render();
    }catch(error){if(requestId!==state.requestId)return;setStatus(error.message||"Something went wrong while loading the news.","error");$("#result-count").textContent="Feed unavailable";$("#load-more").hidden=true;}
    finally{if(requestId===state.requestId){state.loading=false;$("#load-more").disabled=false;$("#page-progress").style.width="100%";setTimeout(()=>$("#page-progress").style.width="0",350);}}
  }
  const selectQuery=(query,button)=>{state.savedOnly=false;state.query=query;state.page=1;$("#search-input").value="";$("#saved-toggle").classList.remove("active");categories.forEach(item=>item.classList.toggle("active",item===button));loadNews(false);};
  $("#search-form").addEventListener("submit",event=>{event.preventDefault();const q=$("#search-input").value.trim();if(!q){notify("Enter a topic to search.");return;}selectQuery(q,null);});
  categories.forEach(button=>button.addEventListener("click",()=>selectQuery(button.dataset.query,button)));
  $("#load-more").addEventListener("click",()=>{if(state.loading||state.savedOnly)return;state.page++;loadNews(true);});
  $("#refresh-button").addEventListener("click",()=>{state.page=1;loadNews(false);});
  $("#news-grid").addEventListener("click",event=>{const button=event.target.closest("[data-save]");if(!button)return;const key=decodeURIComponent(button.dataset.save);const article=state.articles.find(item=>articleKey(item)===key)||state.saved.get(key);if(state.saved.has(key)){state.saved.delete(key);notify("Removed from your reading list.");}else if(article){state.saved.set(key,article);notify("Saved for later.");}updateSavedCount();render();});
  $("#saved-toggle").addEventListener("click",()=>{state.savedOnly=!state.savedOnly;$("#saved-toggle").classList.toggle("active",state.savedOnly);if(state.savedOnly){state.requestId++;state.loading=false;render();}else{state.page=1;loadNews(false);}});
  $("#theme-toggle").addEventListener("click",()=>{const dark=document.body.classList.toggle("dark");try{localStorage.setItem("webgazette-theme",dark?"dark":"light");}catch{}$("#theme-icon").textContent=dark?"☼":"◐";$("#theme-toggle").setAttribute("aria-label",dark?"Switch to light theme":"Switch to dark theme");});
  try{if(localStorage.getItem("webgazette-theme")==="dark"){document.body.classList.add("dark");$("#theme-icon").textContent="☼";$("#theme-toggle").setAttribute("aria-label","Switch to light theme");}}catch{}
  $("#today-date").textContent=new Intl.DateTimeFormat(undefined,{weekday:"short",day:"numeric",month:"short",year:"numeric"}).format(new Date()).toUpperCase();
  updateSavedCount();loadNews(false);
})();