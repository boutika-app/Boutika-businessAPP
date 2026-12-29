import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const schema=z.object({saleId:z.string().min(1)}).strict();
export async function GET(request:NextRequest){
 const session=await getAuthenticatedSession();if(!session)return NextResponse.json({error:"Authentification requise."},{status:401});
 if(!session.permissions.includes("sales.read"))return NextResponse.json({error:"Permission insuffisante."},{status:403});
 const url=new URL(request.url),q=(url.searchParams.get("q")||"").trim().slice(0,80),requestedPeriod=url.searchParams.get("period")||"all",period=["all","day","week","month","year"].includes(requestedPeriod)?requestedPeriod:"all",now=new Date();
 const from=new Date(now);if(period==="day")from.setHours(0,0,0,0);else if(period==="week"){from.setDate(now.getDate()-((now.getDay()+6)%7));from.setHours(0,0,0,0);}else if(period==="month"){from.setDate(1);from.setHours(0,0,0,0);}else if(period==="year"){from.setMonth(0,1);from.setHours(0,0,0,0);}
 try{
  const invoices=await prisma.invoice.findMany({where:{organizationId:session.company.id,...(period==="all"?{}:{createdAt:{gte:from}}),...(q?{OR:[{reference:{contains:q,mode:"insensitive"}},{sale:{reference:{contains:q,mode:"insensitive"}}},{customer:{name:{contains:q,mode:"insensitive"}}}]}:{})},orderBy:{createdAt:"desc"},take:200,include:{customer:{select:{id:true,name:true,phone:true}},sale:{include:{payments:true}},items:{include:{product:{select:{name:true,sku:true,unit:true}}}}}});
  return NextResponse.json({invoices:invoices.map(i=>{const total=i.items.reduce((sum,x)=>sum+Number(x.quantity)*Number(x.unitPrice),0),paid=i.sale?.payments.reduce((sum,p)=>sum+Number(p.amount),0)||0;return{id:i.id,reference:i.reference,createdAt:i.createdAt.toISOString(),customer:i.customer,saleId:i.saleId,saleReference:i.sale?.reference||null,total,paid,due:Math.max(0,total-paid),items:i.items.map(x=>({productId:x.productId,name:x.product.name,sku:x.product.sku,unit:x.product.unit,quantity:Number(x.quantity),unitPrice:Number(x.unitPrice),lineTotal:Number(x.quantity)*Number(x.unitPrice)}))};})},{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"Liste des factures indisponible."},{status:503});}
}
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 const session=await getAuthenticatedSession();if(!session)return NextResponse.json({error:"Authentification requise."},{status:401});
 if(!session.permissions.includes("sales.write"))return NextResponse.json({error:"Permission insuffisante."},{status:403});
 let input:z.infer<typeof schema>;try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Vente invalide."},{status:400})}
 try{
  const result=await prisma.$transaction(async tx=>{
   const sale=await tx.sale.findFirst({where:{id:input.saleId,organizationId:session.company.id},include:{items:true}});
   if(!sale)throw new Error("SALE_NOT_FOUND");
   const existing=await tx.invoice.findFirst({where:{organizationId:session.company.id,saleId:sale.id},select:{id:true,reference:true,createdAt:true}});
   if(existing)return{invoice:existing,replayed:true};
   const reference="FAC-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+randomUUID().slice(0,8).toUpperCase();
   const invoice=await tx.invoice.create({data:{organizationId:session.company.id,reference,isDemo:sale.isDemo,saleId:sale.id,customerId:sale.customerId,items:{create:sale.items.map(i=>({productId:i.productId,quantity:i.quantity,unitPrice:i.unitPrice}))}},select:{id:true,reference:true,createdAt:true}});
   await tx.auditLog.create({data:{organizationId:session.company.id,actorUserId:session.user.id,action:"INVOICE_CREATED",resource:"Invoice",resourceId:invoice.id,metadata:{reference,saleId:sale.id}}});
   return{invoice,replayed:false};
  },{isolationLevel:"Serializable",maxWait:10_000,timeout:15_000});
  return NextResponse.json({created:!result.replayed,replayed:result.replayed,invoice:{id:result.invoice.id,reference:result.invoice.reference,createdAt:result.invoice.createdAt.toISOString()}},{status:result.replayed?200:201,headers:{"Cache-Control":"no-store"}});
 }catch(error){if(error instanceof Error&&error.message==="SALE_NOT_FOUND")return NextResponse.json({error:"Vente introuvable."},{status:404});return NextResponse.json({error:"Création de la facture impossible."},{status:503});}
}
