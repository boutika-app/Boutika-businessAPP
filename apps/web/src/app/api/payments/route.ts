import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";
import { paymentAccountCode, postJournalEntry } from "../../../server/accounting/ledger";
import { hasTwoDecimalPlaces } from "../../../server/domain/money";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({ saleId: z.string().min(1), idempotencyKey: z.string().uuid(), amount: z.number().finite().positive().max(1_000_000_000).refine(hasTwoDecimalPlaces), method: z.enum(["CASH","MOBILE_MONEY","CARD","BANK_TRANSFER","OTHER"]), reference: z.string().trim().max(120).optional().default(""), note: z.string().trim().max(500).optional().default("") }).strict();
function sameOrigin(request:NextRequest){return request.headers.get("origin")===new URL(request.url).origin;}
export async function GET(request:NextRequest){
 const session=await getAuthenticatedSession();if(!session)return NextResponse.json({error:"Authentification requise."},{status:401});
 if(!session.permissions.includes("sales.read"))return NextResponse.json({error:"Permission insuffisante."},{status:403});
 const saleId=request.nextUrl.searchParams.get("saleId");if(!saleId)return NextResponse.json({error:"Vente requise."},{status:400});
 try{const sale=await prisma.sale.findFirst({where:{id:saleId,organizationId:session.company.id},include:{payments:{orderBy:{createdAt:"asc"}} ,items:true}});if(!sale)return NextResponse.json({error:"Vente introuvable."},{status:404});const total=sale.items.reduce((sum,i)=>sum+Number(i.quantity)*Number(i.unitPrice),0);const paid=sale.payments.reduce((sum,p)=>sum+Number(p.amount),0);return NextResponse.json({payments:sale.payments.map(p=>({id:p.id,amount:Number(p.amount),method:p.method,reference:p.reference,note:p.note,createdAt:p.createdAt.toISOString()})),total,paid,due:Math.max(0,total-paid)},{headers:{"Cache-Control":"no-store"}});}catch{return NextResponse.json({error:"Paiements indisponibles."},{status:503});}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request))return NextResponse.json({error:"Origine non autorisée."},{status:403});
 const session=await getAuthenticatedSession();if(!session)return NextResponse.json({error:"Authentification requise."},{status:401});
 if(!session.permissions.includes("sales.write"))return NextResponse.json({error:"Permission insuffisante."},{status:403});
 let input:z.infer<typeof schema>;try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Informations de paiement invalides."},{status:400})}
 try{
  const result=await prisma.$transaction(async tx=>{
   const previous=await tx.payment.findFirst({where:{organizationId:session.company.id,idempotencyKey:input.idempotencyKey}});
   if(previous){if(previous.saleId!==input.saleId||Number(previous.amount)!==input.amount||previous.method!==input.method)throw new Error("IDEMPOTENCY_KEY_REUSED");return {payment:previous,replayed:true};}
   const sale=await tx.sale.findFirst({where:{id:input.saleId,organizationId:session.company.id},include:{items:true,payments:true}});
   if(!sale)throw new Error("SALE_NOT_FOUND");
   const total=sale.items.reduce((sum,i)=>sum+Number(i.quantity)*Number(i.unitPrice),0);
   const paid=sale.payments.reduce((sum,p)=>sum+Number(p.amount),0);
   const due=Math.max(0,total-paid);
   if(input.amount>due)throw new Error("PAYMENT_EXCEEDS_DUE");
   const cashSession=input.method==="CASH"?await tx.cashSession.findFirst({where:{organizationId:session.company.id,closedAt:null},select:{id:true}}):null;
   if(input.method==="CASH"&&!cashSession)throw new Error("CASH_SESSION_NOT_OPEN");
   const payment=await tx.payment.create({data:{organizationId:session.company.id,saleId:sale.id,customerId:sale.customerId,amount:input.amount,idempotencyKey:input.idempotencyKey,method:input.method,reference:input.reference||null,note:input.note||null,receivedBy:session.user.id}});
   if(cashSession)await tx.cashTransaction.create({data:{organizationId:session.company.id,sessionId:cashSession.id,actorUserId:session.user.id,type:"PAYMENT_RECEIPT",amount:input.amount,method:"CASH",reference:input.reference||sale.id,description:input.note||"Paiement reçu",paymentId:payment.id}});
   if(!sale.isDemo) await postJournalEntry(tx,{
    organizationId:session.company.id,sourceType:"PAYMENT",sourceId:payment.id,
    reference:"JRN-PAY-"+payment.id.slice(-12),description:"Règlement de la vente "+sale.id,
    entryDate:payment.createdAt,
    lines:[
     {accountCode:paymentAccountCode(input.method),debit:input.amount,credit:0,label:"Moyen de paiement reçu"},
     {accountCode:"411",debit:0,credit:input.amount,label:"Règlement client"},
    ],
   });
   await tx.auditLog.create({data:{organizationId:session.company.id,actorUserId:session.user.id,action:"SALE_PAYMENT_RECEIVED",resource:"Payment",resourceId:payment.id,metadata:{saleId:sale.id,amount:input.amount,method:input.method}}});
   return {payment,replayed:false};
  },{isolationLevel:"Serializable",maxWait:10_000,timeout:15_000});
  return NextResponse.json({created:true,replayed:result.replayed,payment:{id:result.payment.id,amount:Number(result.payment.amount),method:result.payment.method,createdAt:result.payment.createdAt.toISOString()}},{status:result.replayed?200:201,headers:{"Cache-Control":"no-store"}});
 }catch(error){if(error instanceof Error&&error.message==="IDEMPOTENCY_KEY_REUSED")return NextResponse.json({error:"Cette clé de paiement a déjà été utilisée pour une autre opération."},{status:409});if(error instanceof Error&&error.message==="SALE_NOT_FOUND")return NextResponse.json({error:"Vente introuvable."},{status:404});if(error instanceof Error&&error.message==="PAYMENT_EXCEEDS_DUE")return NextResponse.json({error:"Le paiement dépasse le solde restant."},{status:409});if(error instanceof Error&&error.message==="CASH_SESSION_NOT_OPEN")return NextResponse.json({error:"Ouvrez la caisse avant d’enregistrer un paiement en espèces."},{status:409});return NextResponse.json({error:"Enregistrement du paiement impossible."},{status:503});}
}
