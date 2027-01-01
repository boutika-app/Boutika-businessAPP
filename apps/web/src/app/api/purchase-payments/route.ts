import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";
import { paymentAccountCode, postJournalEntry } from "../../../server/accounting/ledger";
import { hasTwoDecimalPlaces } from "../../../server/domain/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema=z.object({
  purchaseId:z.string().min(1),
  amount:z.number().finite().positive().max(1_000_000_000).refine(hasTwoDecimalPlaces),
  method:z.enum(["CASH","MOBILE_MONEY","CARD","BANK_TRANSFER","OTHER"]),
  reference:z.string().trim().max(120).optional().default(""),
  note:z.string().trim().max(500).optional().default(""),
  idempotencyKey:z.string().uuid(),
}).strict();

export async function GET(){
 const session=await getAuthenticatedSession();
 if(!session)return NextResponse.json({error:"Authentification requise."},{status:401});
 if(!session.permissions.includes("purchases.read"))return NextResponse.json({error:"Permission insuffisante."},{status:403});
 try{
  const purchases=await prisma.purchase.findMany({
   where:{organizationId:session.company.id,isDemo:false},
   include:{supplier:{select:{id:true,name:true,phone:true}},items:{select:{quantity:true,unitCost:true}},payments:{orderBy:{createdAt:"desc"}}},
   orderBy:{createdAt:"desc"},
  });
  const rows=purchases.map(p=>{
   const total=p.items.reduce((s,i)=>s+Number(i.quantity)*Number(i.unitCost),0);
   const paid=p.payments.reduce((s,x)=>s+Number(x.amount),0);
   return {id:p.id,reference:p.reference,createdAt:p.createdAt.toISOString(),supplier:p.supplier?.name||p.supplierName||"Fournisseur non précisé",supplierId:p.supplierId,total,paid,balance:Math.max(0,total-paid),payments:p.payments.map(x=>({id:x.id,amount:Number(x.amount),method:x.method,reference:x.reference,note:x.note,createdAt:x.createdAt.toISOString()}))};
  }).filter(p=>p.balance>0.009||p.paid>0.009);
  return NextResponse.json({purchases:rows,totals:{amount:rows.reduce((s,p)=>s+p.total,0),paid:rows.reduce((s,p)=>s+p.paid,0),balance:rows.reduce((s,p)=>s+p.balance,0)}},{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"Soldes fournisseurs indisponibles."},{status:503});}
}

export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 const session=await getAuthenticatedSession();
 if(!session)return NextResponse.json({error:"Authentification requise."},{status:401});
 if(!session.permissions.includes("purchases.write"))return NextResponse.json({error:"Permission insuffisante."},{status:403});
 let input:z.infer<typeof schema>;
 try{input=schema.parse(await request.json());}catch{return NextResponse.json({error:"Règlement fournisseur invalide."},{status:400});}
 try{
  const result=await prisma.$transaction(async tx=>{
   const replay=await tx.purchasePayment.findFirst({where:{organizationId:session.company.id,idempotencyKey:input.idempotencyKey},include:{purchase:{include:{items:true,payments:true}}}});
   if(replay){
    if(replay.purchaseId!==input.purchaseId||Number(replay.amount)!==input.amount||replay.method!==input.method)throw new Error("IDEMPOTENCY_REUSED");
    const replayTotal=replay.purchase.items.reduce((s,i)=>s+Number(i.quantity)*Number(i.unitCost),0);
    const replayPaid=replay.purchase.payments.reduce((s,p)=>s+Number(p.amount),0);
    return {id:replay.id,replayed:true,remainingBalance:Math.max(0,replayTotal-replayPaid)};
   }
   const purchase=await tx.purchase.findFirst({where:{id:input.purchaseId,organizationId:session.company.id,isDemo:false},include:{items:true,payments:true}});
   if(!purchase)throw new Error("PURCHASE_NOT_FOUND");
   const total=purchase.items.reduce((s,i)=>s+Number(i.quantity)*Number(i.unitCost),0);
   const paid=purchase.payments.reduce((s,p)=>s+Number(p.amount),0);
   const due=Math.max(0,total-paid);
   if(input.amount>due+0.005)throw new Error("AMOUNT_EXCEEDS_BALANCE");
   let cashSessionId:string|undefined;
   if(input.method==="CASH"){
    const active=await tx.cashSession.findFirst({where:{organizationId:session.company.id,closedAt:null},select:{id:true}});
    if(!active)throw new Error("CASH_SESSION_REQUIRED");
    cashSessionId=active.id;
   }
   const payment=await tx.purchasePayment.create({data:{organizationId:session.company.id,purchaseId:purchase.id,idempotencyKey:input.idempotencyKey,amount:input.amount,method:input.method,reference:input.reference||null,note:input.note||null}});
   if(cashSessionId){
    await tx.cashTransaction.create({data:{organizationId:session.company.id,sessionId:cashSessionId,actorUserId:session.user.id,type:"CASH_OUT",amount:input.amount,method:"CASH",reference:input.reference||purchase.reference,description:"Règlement fournisseur · "+purchase.reference}});
   }
   await postJournalEntry(tx,{
    organizationId:session.company.id,sourceType:"SUPPLIER_PAYMENT",sourceId:payment.id,
    reference:"JRN-SUP-"+payment.id.slice(-12),description:"Règlement fournisseur · "+purchase.reference,
    entryDate:payment.createdAt,
    lines:[
     {accountCode:"401",debit:input.amount,credit:0,label:"Diminution dette fournisseur · "+purchase.reference},
     {accountCode:paymentAccountCode(input.method),debit:0,credit:input.amount,label:"Décaissement fournisseur"},
    ],
   });
   await tx.auditLog.create({data:{organizationId:session.company.id,actorUserId:session.user.id,action:"SUPPLIER_PAYMENT_RECORDED",resource:"PurchasePayment",resourceId:payment.id,metadata:{purchaseId:purchase.id,amount:input.amount,method:input.method,remainingBalance:due-input.amount}}});
   return {id:payment.id,replayed:false,remainingBalance:due-input.amount};
  },{isolationLevel:"Serializable",maxWait:10000,timeout:15000});
  return NextResponse.json({success:true,...result},{status:result.replayed?200:201,headers:{"Cache-Control":"no-store"}});
 }catch(error){
  const m=error instanceof Error?error.message:"";
  if(m==="IDEMPOTENCY_REUSED")return NextResponse.json({error:"Cette clé de règlement a déjà servi à une autre opération."},{status:409});
  if(m==="PURCHASE_NOT_FOUND")return NextResponse.json({error:"Achat introuvable."},{status:404});
  if(m==="AMOUNT_EXCEEDS_BALANCE")return NextResponse.json({error:"Le règlement dépasse le solde dû au fournisseur."},{status:409});
  if(m==="CASH_SESSION_REQUIRED")return NextResponse.json({error:"Ouvrez une session de caisse avant de régler en espèces."},{status:409});
  return NextResponse.json({error:"Règlement fournisseur impossible."},{status:503});
 }
}
