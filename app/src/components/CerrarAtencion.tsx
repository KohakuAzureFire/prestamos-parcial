"use client";
import {useState} from "react";
import {clienteAcciones} from "@/lib/clienteAcciones";

export default function CerrarAtencion({pago}:{pago:string}){
  const [ocupado,setOcupado]=useState(false);
  const [mensaje,setMensaje]=useState("");
  async function cerrar(){
    if(ocupado || !confirm("¿Emitir el comprobante solo por los pagos confirmados?")) return;
    setOcupado(true);
    try{
      const {error}=await (await clienteAcciones()).rpc("cerrar_atencion",{p_pago:pago});
      if(error) setMensaje(error.message);
      else window.location.reload();
    }catch{setMensaje("Revisa tu conexión y vuelve a intentar.");}
    finally{setOcupado(false);}
  }
  return <div><button className="btn btn-primary" disabled={ocupado} onClick={cerrar}>
    Cerrar y emitir comprobante
  </button>{mensaje && <p role="alert">{mensaje}</p>}</div>;
}
