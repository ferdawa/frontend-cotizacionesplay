import React,{useEffect,useRef,useState,useCallback} from "react";
import {X} from "lucide-react";

export async function accountRequest(action,data={}){
  const response=await fetch("/api/account",{method:"POST",cache:"no-store",redirect:"error",
    headers:{"Content-Type":"application/json","X-CP-Account":"1"},
    body:JSON.stringify({action,...data})});
  const result=await response.json();
  if(!response.ok||result.unavailable){
    const error=Error(result.error||"Servicio de cuentas no disponible.");
    error.public=true;
    error.status=response.status;
    throw error;
  }
  return result;
}

function readLink(){
  const m=window.location.hash.match(/^#(confirmar|recuperar|cancelar)=([\w-]{43})$/);
  return m?{action:({confirmar:"verify",recuperar:"reset",cancelar:"unsubscribe"})[m[1]],key:m[2]}:null;
}

export function useAccount(guest,local){
  const [state,setState]=useState({});
  const [link,setLink]=useState(readLink);
  const [open,setOpen]=useState(!!link);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const version=useRef(0);
  const pending=useRef(false);
  const refresh=useCallback(async()=>{
    if(pending.current || document.hidden)return;
    const seq=++version.current;
    try{
      const result=await accountRequest("state");
      if(seq===version.current && "user" in result){
        setState(result);
        setError("");
      }
    }catch{
      if(seq===version.current)setError("No se pudo sincronizar la cuenta. Vuelve a intentarlo.");
    }
  },[]);
  useEffect(()=>{
    if(readLink())window.history.replaceState(null,"",window.location.pathname+window.location.search);
    refresh();
    const onStorage=e=>{if(e.key==="cp.account.change")refresh();};
    window.addEventListener("storage",onStorage);
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{
      window.removeEventListener("storage",onStorage);
      window.removeEventListener("focus",refresh);
      document.removeEventListener("visibilitychange",refresh);
    };
  },[refresh]);
  useEffect(()=>{
    if(!state.user)return;
    const timer=setInterval(refresh,300000);
    return ()=>clearInterval(timer);
  },[refresh,state.user]);
  const user=state.user;
  async function perform(action,data={}){
    if(pending.current){setError("Espera a que se guarde el cambio anterior.");return false;}
    ++version.current;
    pending.current=true;
    setBusy(true);
    setError("");
    try{
      const result=await accountRequest(action,{owner:user?.id,...data});
      setState(prev=>({...prev,...result,info:result.info||""}));
      if(["verify","reset","unsubscribe"].includes(action))setLink(null);
      if(action!=="forgot"){
        try{localStorage.setItem("cp.account.change",String(Date.now()));}catch{}
      }
      return true;
    }catch(e){
      setError(e.public?e.message:"No pudimos guardar el cambio. Revisa tu conexión.");
      if(e.status===401 && user && action!=="google")setState(prev=>({...prev,user:null}));
      return false;
    }finally{
      pending.current=false;
      setBusy(false);
    }
  }
  function show(){
    setOpen(true);
    if(!("user" in state))refresh();
  }
  function close(){
    setOpen(false);setLink(null);setError("");
    setState(prev=>({...prev,info:""}));
  }
  const saved=user?{favorites:user.favorites,toggleFavorite:id=>perform("favorite",{id,favorite:!user.favorites.includes(id)})}:guest;
  const targets=user?{targets:user.targets,mailIds:user.mailIds,canMail:user.verified && state.mailAvailable,
    save:(id,target,mail=false)=>perform("target",{id,target,mail})}:local;
  return {...state,open,show,close,perform,error,busy,link,refresh,guest,saved,targets};
}

let googleScript;
function GoogleButton({clientId,linking,submit}){
  const container=useRef(null);
  const latest=useRef(submit);
  latest.current=submit;
  const [error,setError]=useState(false);
  useEffect(()=>{
    let active=true;
    if(!googleScript)googleScript=new Promise((resolve,reject)=>{
      const tag=document.createElement("script");
      tag.src="https://accounts.google.com/gsi/client";
      tag.async=true;
      tag.onload=resolve;
      tag.onerror=()=>{googleScript=null;reject();};
      document.head.appendChild(tag);
    });
    googleScript.then(async()=>{
      if(!active)return;
      const {nonce}=await accountRequest("challenge");
      if(!active)return;
      const api=window.google.accounts.id;
      api.initialize({client_id:clientId,nonce,callback:({credential})=>{if(active)latest.current("google",{credential});}});
      api.renderButton(container.current,{theme:"outline",size:"large",text:"continue_with",locale:"es"});
    }).catch(()=>{if(active)setError(true);});
    return ()=>{active=false;};
  },[clientId]);
  return <div className="cp-google">
    {linking && <p>Vincula la cuenta de Google con este mismo correo.</p>}
    <div ref={container}/>
    {error && <p role="alert">Google no está disponible. Vuelve a abrir Mi cuenta.</p>}
  </div>;
}

export function AccountDialog({account}){
  const {user,clientId,mailAvailable,perform,info,busy,close,link,error,guest}=account;
  const [mode,setMode]=useState("login");
  const [email,setEmail]=useState("");
  const dialog=useRef(null);
  useEffect(()=>{
    const el=dialog.current;
    if(el.showModal)el.showModal();else el.setAttribute("open","");
    return ()=>el.close?.();
  },[]);
  const page=link?.action==="verify"&&!user?"login":link?.action||(user?"profile":mode);
  const titles={login:"Iniciar sesión",register:"Crear cuenta",forgot:"Recuperar contraseña",
    reset:"Nueva contraseña",verify:"Confirmar correo",unsubscribe:"Desactivar alerta por correo",profile:"Mi cuenta"};
  const fields=["login","register","forgot","reset"].includes(page);
  const imported=guest.favorites.filter(id=>Number.isSafeInteger(id)&&!user?.favorites.includes(id));
  async function submit(event){
    event.preventDefault();
    const password=event.currentTarget.elements.password?.value;
    if(await perform(page,{email,password,key:link?.key}) && page!=="forgot")setMode("login");
  }
  return <dialog className="cp-account" aria-labelledby="account-title" ref={dialog} onCancel={close}>
    <div className="flex items-center justify-between gap-3">
      <h2 id="account-title">{titles[page]}</h2>
      <button type="button" aria-label="Cerrar ventana de cuenta" onClick={close}><X/></button>
    </div>
    {fields && <>
      <p>{page==="forgot"?"Te enviaremos un enlace para cambiar tu contraseña.":page==="reset"?"Al guardar se cerrarán las sesiones anteriores.":link?"Ingresa con la cuenta que quieres confirmar.":"Guarda favoritos entre dispositivos y administra tus alertas de precio."}</p>
      {page==="register" && mailAvailable===false && <p>Por ahora puedes sincronizar favoritos y objetivos. La recuperación de contraseña y el envío de alertas están pendientes de activación.</p>}
      <form key={page} method="post" onSubmit={submit}>
        {page!=="reset" && <label>Correo electrónico<input name="email" autoComplete="username" type="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>}
        {page!=="forgot" && <label>Contraseña<input type="password" name="password" required minLength={12} maxLength={128}
          autoComplete={page==="login"?"current-password":"new-password"} placeholder={page==="login"?"":"Mínimo 12 caracteres"}/></label>}
        <button disabled={busy} className="cp-blue">{page==="forgot"?"Enviar enlace":page==="reset"?"Guardar contraseña":titles[page]}</button>
      </form>
      {page!=="reset" && <div className="cp-account-links">
        {page==="login" && !link && <button onClick={()=>setMode("register")}>Crear cuenta</button>}
        {page==="login" && mailAvailable && !link && <button onClick={()=>setMode("forgot")}>Olvidé mi contraseña</button>}
        {page!=="login" && <button onClick={()=>setMode("login")}>Volver a iniciar sesión</button>}
      </div>}
    </>}
    {page==="profile" && <>
      <p><b>{user.email}</b></p>
      <p>{user.favorites.length} {user.favorites.length===1?"favorito":"favoritos"} · {user.mailIds.length} {user.mailIds.length===1?"alerta":"alertas"} por correo</p>
      <p>{!mailAvailable?"El envío de correos aún no está configurado.":user.verified?"Correo confirmado. Elige un precio objetivo en la ficha de un juego.":"Confirma tu correo para recibir alertas de precio."}</p>
      {mailAvailable && !user.verified && <button disabled={busy} className="home-link" onClick={()=>perform("resend")}>Enviar confirmación</button>}
      {imported.length>0 && <button className="cp-blue" disabled={busy} onClick={()=>perform("import",{ids:imported})}>Importar favoritos de este navegador ({imported.length})</button>}
      <div className="cp-account-links">
        <button disabled={busy} onClick={account.refresh}>Sincronizar ahora</button>
        <button disabled={busy} onClick={()=>perform("logout")}>Cerrar sesión</button>
      </div>
    </>}
    {clientId && (["login","register"].includes(page) || (page==="profile" && user.verified && !user.google)) &&
      <GoogleButton key={user?.id||"guest"} clientId={clientId} linking={!!user} submit={perform}/>}
    {["verify","unsubscribe"].includes(page) && <button className="cp-blue" disabled={busy} onClick={()=>perform(page,{key:link.key})}>{page==="verify"?"Confirmar "+user.email:"Dejar de recibir esta alerta"}</button>}
    {error?<p role="alert">{error}</p>:<p role="status">{busy?"Procesando…":info}</p>}
  </dialog>;
}
