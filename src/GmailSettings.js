import React,{useEffect,useState} from "react";

export default function GmailSettings({api,token,request}){
  const [status,setStatus]=useState(null);
  const [busy,setBusy]=useState(false);
  const [revision,refresh]=useState(0);
  const [message,setMessage]=useState(window.location.hash==="#gmail-error"?
    "No se pudo autorizar. Revisa el correo del remitente y los permisos de Google.":"");
  useEffect(()=>{
    let active=true;
    request(api,"admin/gmail",token).then(data=>{if(active)setStatus(data);})
      .catch(()=>{if(active)setMessage("No se pudo consultar la conexión con Gmail.");});
    return ()=>{active=false;};
  },[api,token,request,revision]);
  async function action(type){
    setBusy(true);
    setMessage("");
    try{
      if(type==="disconnect"){
        await request(api,"admin/gmail",token,"DELETE");
        setMessage("Gmail desconectado. Las alertas se conservan sin enviar correos.");
      }else{
        const result=await request(api,"admin/gmail/"+type,token,"POST");
        if(type==="connect"){
          if(new URL(result.url).origin!=="https://accounts.google.com")throw Error("Destino no válido.");
          window.location.assign(result.url);
          return;
        }
        setMessage("Gmail aceptó la prueba. Revisa la bandeja de entrada del remitente.");
      }
      refresh(n=>n+1);
    }catch(error){setMessage(error.message);}
    finally{setBusy(false);}
  }
  return <section className="max-w-2xl rounded-xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
    <h2 className="font-bold text-xl">Correo de Cotizaciones Play</h2>
    <p>Las alertas, confirmaciones y recuperaciones se envían desde una sola cuenta. Solo el administrador autoriza el envío.</p>
    {status && <>
      <p><strong>{status.connected?"Gmail conectado":"Gmail sin conectar"}</strong> {status.sender}</p>
      {!status.connected && <>
        <p>Activa <a className="home-link" href="https://console.cloud.google.com/apis/library/gmail.googleapis.com" target="_blank" rel="noreferrer">Gmail API</a> y registra esta URI de redirección en el cliente web de Google.</p>
        <code className="block break-all p-3 rounded-lg bg-zinc-950">{status.callback}</code>
        {!status.configured && <p>En Render configura GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET y GMAIL_SENDER_EMAIL. Guarda los cambios y espera el despliegue.</p>}
        <p>Al volver de Google, ingresa nuevamente al panel y envía una prueba.</p>
      </>}
      <div className="flex flex-wrap gap-4">
        {status.connected && <button className="cp-blue" disabled={busy} onClick={()=>action("test")}>Enviar prueba al remitente</button>}
        {status.configured && <button className={status.connected?"home-link":"cp-blue"} disabled={busy} onClick={()=>action("connect")}>{status.connected?"Volver a autorizar":"Conectar Gmail"}</button>}
        {status.connected && <button disabled={busy} onClick={()=>action("disconnect")}>Desconectar</button>}
      </div>
    </>}
    <p role="status" className="text-sky-300">{busy?"Procesando…":message}</p>
  </section>;
}
