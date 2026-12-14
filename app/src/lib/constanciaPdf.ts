import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { codigo, fechaCorta } from "./operaciones";
import { formatImporte as money } from "./presentacion";
import { soles } from "./soles";
import type { Constancia } from "@/components/ConstanciaPDF";

const navy="#102947", teal="#009f97", gray="#eef3f8", mint="#bff2de";
export function generarConstancia(p: Constancia, qr:string) {
  const ticket=p.comprobante!=="Factura";
  const m=ticket?4:14, width=ticket?80:210, right=width-m, area=right-m;
  const title=p.comprobante ? p.comprobante.toUpperCase()+" ELECTRÓNICA" : "CONSTANCIA DE PAGO";
  const folio=p.folio||p.id.slice(0,8).toUpperCase();
  const time=new Date(p.created_at).toLocaleTimeString("es-PE",{timeZone:"America/Lima",hour12:false});
  const fecha=fechaCorta(p.fecha_operacion||p.created_at)+"   "+time;
  const medios:Record<string,string>={legal:"Recuperación judicial",efectivo:"Efectivo",transferencia:"Transferencia",yape:"Yape",mercadopago:"Mercado Pago"};
  const medio=medios[p.medio_pago||"efectivo"]||p.medio_pago||"—";
  const doc=p.ruc||p.dni||"—";
  const masked=doc.replace(/^(..)(.+)(..)$/,(_,a,b,c)=>a+"*".repeat(b.length)+c);
  const nota="USO ACADÉMICO · SIN VALOR TRIBUTARIO";
  const d=new jsPDF({format:ticket?[80,2500]:"a4",compress:true});
  d.setProperties({title:title+" "+folio});
  let y=0;
  function text(value:string,x:number,base:number,size=10,bold=false,align:"left"|"center"|"right"="left",color=navy,max=area){
    d.setFont("helvetica",bold?"bold":"normal").setFontSize(size).setTextColor(color);
    const w=d.getTextWidth(value);
    if(w>max)d.setFontSize(size*max/w);
    d.text(value,x,base,{align});
  }
  function bar(top:number,h:number,bg:string){
    d.setFillColor(bg).rect(m,top,area,h,"F");
  }
  function brand(x:number,base:number){
    d.setFillColor(teal);
    for(let i=0;i<3;i++)d.roundedRect(x+3*i,base-3-2*i,2.3,3+2*i,.35,.35,"F");
    text("Préstamos",x+10,base,ticket?19:25,true);
  }
  function line(label:string,value:string,x=m,w=area,l=ticket?25:39){
    const size=ticket?8:10;
    text(label,x,y,size,true,"left",navy,l-1);
    d.setFont("helvetica","normal").setFontSize(size);
    const rows:string[]=d.splitTextToSize(value,w-l);
    for(const row of rows){
      text(row,x+l,y,size);
      y+=ticket?4.4:6;
    }
    y+=ticket?1:2;
  }
  function band(label:string){
    bar(y,ticket?6:9,navy);
    text(label,ticket?40:m+3,y+(ticket?4.3:6.2),ticket?9:12,true,ticket?"center":"left","#ffffff");
    y+=ticket?6:9;
  }
  function total(){
    bar(y,ticket?9:13,mint);
    text("TOTAL PAGADO",m+2,y+(ticket?5.9:8.6),ticket?10:15,true);
    text(money(p.importe),right-2,y+(ticket?5.9:8.6),ticket?11:16,true,"right",navy,area/2);
    y+=ticket?14:21;
    d.setFont("helvetica","bold").setFontSize(ticket?8:11);
    for(const row of d.splitTextToSize("Son: "+soles(p.importe),area)){
      text(row,m,y,ticket?8:11,true);
      y+=ticket?4:6;
    }
    y+=3;
  }
  function info(){
    if(p.partes && p.partes.length>1){
      for(const parte of p.partes){
        if(!ticket && y>225){d.addPage();y=25;}
        line(medios[parte.medio] || parte.medio,money(parte.importe)
          +(parte.fecha!==p.fecha_operacion?" · "+fechaCorta(parte.fecha):"")
          +(parte.referencia?" · "+parte.referencia:""));
      }
      if(!ticket && y>176){d.addPage();y=25;}
    }
    if(p.referencia_operacion)line("N.º de operación",p.referencia_operacion);
    line("Asesor",p.asesor);
    if(!ticket)line("Agencia de cobro",p.agencia_cobro);
    if(p.agencia_origen!==p.agencia_cobro)line("Agencia de origen",p.agencia_origen);
    if(p.verificado_mp)line("Verificación","Mercado Pago");
    if(p.fecha_simulada)line("Fecha de prueba","Registro real: "+new Date(p.created_at).toLocaleString("es-PE",{timeZone:"America/Lima"}));
    if(p.demostracion_medio)line("Validación","Medio declarado, sin validación bancaria.");
  }
  function boleta(){
    brand(17,12);
    text("Agencia "+p.agencia_cobro,40,19,11,true,"center");
    bar(22,.5,teal);
    text(title,40,30,13,true,"center");
    text(folio,40,36,11,false,"center");
    y=45;
    line("Fecha",fecha);
    line("Cliente",p.cliente);
    line(p.ruc?"RUC":"DNI",masked);
    line("Préstamo",codigo(p.prestamo_id));
    line("Medio de pago",medio);
    y+=2;
    band("DETALLE DE PAGO");
    for(const c of p.cuotas){
      bar(y,6,gray);
      text("Abono a cuota "+String(c.numero).padStart(2,"0"),40,y+4.2,9,true,"center");
      y+=11;
      const conceptos:[string,number][]=[["Capital",c.capital],["Interés",c.interes]];
      if(c.mora)conceptos.push(["Mora",c.mora]);
      for(const [label,n] of conceptos){
        text(label,m+2,y,9);
        text(money(n),right-2,y,9,false,"right",navy,46);
        d.setDrawColor("#cdd7e2").line(m,y+1.6,right,y+1.6);
        y+=6;
      }
    }
    total();
    info();
    d.addImage(qr,"PNG",28,y,24,24);
    text("Verificar en la agencia",40,y+27,7,false,"center");
    y+=31;
    bar(y,7,gray);
    text(nota,40,y+4.7,8,true,"center");
    return y+11;
  }
  if(ticket){
    // Medir primero para que el rollo termine justo después del pie.
    const alto=boleta();
    d.addPage([80,alto],"portrait");
    d.deletePage(1);
    boleta();
    return d;
  }
  brand(m,23);
  text("Agencia "+p.agencia_cobro,m,32,14,true);
  d.setDrawColor(navy).setLineWidth(.55).roundedRect(116,12,80,23,2,2);
  text(title,156,22,14,true,"center");
  text(folio,156,30,13,true,"center");
  bar(41,.65,teal);
  y=51;
  line("Razón social",p.cliente,m,94,27);
  line("RUC",masked,m,94,27);
  line("Préstamo",codigo(p.prestamo_id),m,94,27);
  const leftEnd=y;
  y=51;
  line("Fecha de emisión",fecha,112,84,34);
  line("Moneda","Soles (PEN)",112,84,34);
  line("Medio de pago",medio,112,84,34);
  autoTable(d,{
    startY:Math.max(y,leftEnd)+5,margin:{top:24,bottom:22,left:m,right:m},theme:"grid",
    head:[["Concepto","Capital","Interés","Mora","Importe"]],
    body:p.cuotas.map(c=>["Cuota "+String(c.numero).padStart(2,"0"),...[c.capital,c.interes,c.mora||0,c.importe].map(n=>money(n).slice(3))]),
    styles:{halign:"right",fontSize:10,cellPadding:3,textColor:navy},
    headStyles:{fillColor:navy,textColor:"#ffffff"},
    columnStyles:{0:{halign:"left"}},
    didParseCell:cell=>{if(cell.column.index===0) cell.cell.styles.halign="left";}
  });
  y=(d as jsPDF & {lastAutoTable:{finalY:number}}).lastAutoTable.finalY+6;
  if(y>140){d.addPage();y=25;}
  total();
  band("Datos de la operación");
  y+=7;
  info();
  y+=4;
  d.addImage(qr,"PNG",m,y,32,32);
  text("Verificar en la agencia",m+37,y+16,10,true);
  bar(y+37,.6,teal);
  const pages=d.getNumberOfPages();
  for(let i=1;i<=pages;i++){
    d.setPage(i);
    if(i>1)text(title+"   /   "+folio,m,15,10,true);
    bar(277,9,gray);
    text(nota,105,283,10,true,"center");
    text(i+" / "+pages,right-2,283,9,false,"right");
  }
  return d;
}
