import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../server/infrastructure/prisma";
import { getAuthenticatedSession } from "../../../server/auth/session";
import { postJournalEntry } from "../../../server/accounting/ledger";
import { hasTwoDecimalPlaces } from "../../../server/domain/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open"), openingFloat: z.number().finite().min(0).max(1_000_000_000).refine(hasTwoDecimalPlaces), note: z.string().trim().max(500).optional().default("") }).strict(),
  z.object({ action: z.literal("close"), closingCount: z.number().finite().min(0).max(1_000_000_000).refine(hasTwoDecimalPlaces), note: z.string().trim().max(500).optional().default("") }).strict(),
  z.object({ action: z.literal("entry"), type: z.enum(["EXPENSE","CASH_IN","CASH_OUT"]), amount: z.number().finite().positive().max(1_000_000_000).refine(hasTwoDecimalPlaces), method: z.literal("CASH").default("CASH"), reference: z.string().trim().max(120).optional().default(""), description: z.string().trim().min(2).max(500), ledgerAccountCode: z.enum(["601","613","625","626","635","661"]).optional().default("625") }).strict(),
]);

function balance(opening: number, transactions: {type:string;amount:unknown}[]) {
  return transactions.reduce((sum, item) => {
    if ("method" in item && item.method !== "CASH") return sum;
    const amount = Number(item.amount);
    return sum + (["EXPENSE","CASH_OUT"].includes(item.type) ? -amount : amount);
  }, opening);
}

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) return NextResponse.json({error:"Authentification requise."},{status:401});
  if (!session.permissions.includes("cash.read")) return NextResponse.json({error:"Permission insuffisante."},{status:403});
  try {
    const [active, recent] = await Promise.all([
      prisma.cashSession.findFirst({where:{organizationId:session.company.id,closedAt:null},orderBy:{openedAt:"desc"},include:{openedBy:{select:{fullName:true}},transactions:{orderBy:{createdAt:"desc"}}}}),
      prisma.cashSession.findMany({where:{organizationId:session.company.id,closedAt:{not:null}},orderBy:{closedAt:"desc"},take:20,include:{openedBy:{select:{fullName:true}},transactions:{select:{type:true,amount:true,method:true}}}}),
    ]);
    return NextResponse.json({
      active: active ? {id:active.id,openedAt:active.openedAt.toISOString(),openedBy:active.openedBy.fullName,openingFloat:Number(active.openingFloat),balance:balance(Number(active.openingFloat),active.transactions),transactions:active.transactions.map(t=>({id:t.id,type:t.type,amount:Number(t.amount),method:t.method,description:t.description,reference:t.reference,ledgerAccountCode:t.ledgerAccountCode,createdAt:t.createdAt.toISOString()}))} : null,
      history:recent.map(item=>({id:item.id,openedAt:item.openedAt.toISOString(),closedAt:item.closedAt?.toISOString(),openedBy:item.openedBy.fullName,openingFloat:Number(item.openingFloat),closingCount:item.closingCount===null?null:Number(item.closingCount),expected:balance(Number(item.openingFloat),item.transactions)}))
    },{headers:{"Cache-Control":"no-store"}});
  } catch { return NextResponse.json({error:"Données de caisse indisponibles."},{status:503}); }
}

export async function POST(request:NextRequest) {
  if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
  const session=await getAuthenticatedSession();
  if(!session)return NextResponse.json({error:"Authentification requise."},{status:401});
  if(!session.permissions.includes("cash.write"))return NextResponse.json({error:"Permission insuffisante."},{status:403});
  let input:z.infer<typeof schema>;
  try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Opération de caisse invalide."},{status:400})}
  try{
    const result=await prisma.$transaction(async tx=>{
      const active=await tx.cashSession.findFirst({where:{organizationId:session.company.id,closedAt:null},include:{transactions:true}});
      if(input.action==="open"){
        if(active)throw new Error("SESSION_ALREADY_OPEN");
        const created=await tx.cashSession.create({data:{organizationId:session.company.id,openedById:session.user.id,openingFloat:input.openingFloat,note:input.note||null}});
        if(input.openingFloat>0) await postJournalEntry(tx,{
          organizationId:session.company.id,sourceType:"CASH_OPENING",sourceId:created.id,
          reference:"JRN-OPEN-"+created.id.slice(-12),description:"Fond initial de caisse",
          entryDate:created.openedAt,
          lines:[
            {accountCode:"571",debit:input.openingFloat,credit:0,label:"Ouverture de caisse"},
            {accountCode:"471",debit:0,credit:input.openingFloat,label:"Contrepartie du fond initial"},
          ],
        });
        await tx.auditLog.create({data:{organizationId:session.company.id,actorUserId:session.user.id,action:"CASH_SESSION_OPENED",resource:"CashSession",resourceId:created.id,metadata:{openingFloat:input.openingFloat}}});
        return {action:"opened",id:created.id};
      }
      if(!active)throw new Error("SESSION_NOT_OPEN");
      if(input.action==="close"){
        const expected=balance(Number(active.openingFloat),active.transactions);
        const difference=input.closingCount-expected;
        if(Math.abs(difference)>=0.005) await postJournalEntry(tx,{
          organizationId:session.company.id,sourceType:"CASH_CLOSING",sourceId:active.id,
          reference:"JRN-CLOSE-"+active.id.slice(-12),description:"Régularisation à la clôture de caisse",
          entryDate:new Date(),
          lines:difference>0?[
            {accountCode:"571",debit:difference,credit:0,label:"Excédent constaté à la clôture"},
            {accountCode:"758",debit:0,credit:difference,label:"Écart positif de caisse"},
          ]:[
            {accountCode:"658",debit:Math.abs(difference),credit:0,label:"Manquant constaté à la clôture"},
            {accountCode:"571",debit:0,credit:Math.abs(difference),label:"Écart négatif de caisse"},
          ],
        });
        const updated=await tx.cashSession.updateMany({where:{id:active.id,organizationId:session.company.id,closedAt:null},data:{closedById:session.user.id,closedAt:new Date(),closingCount:input.closingCount,note:input.note||active.note}});
        if(updated.count!==1)throw new Error("SESSION_CHANGED");
        await tx.auditLog.create({data:{organizationId:session.company.id,actorUserId:session.user.id,action:"CASH_SESSION_CLOSED",resource:"CashSession",resourceId:active.id,metadata:{expected,closingCount:input.closingCount,difference:input.closingCount-expected}}});
        return {action:"closed",expected,difference:input.closingCount-expected};
      }
      const entry=await tx.cashTransaction.create({data:{organizationId:session.company.id,sessionId:active.id,actorUserId:session.user.id,type:input.type,amount:input.amount,method:input.method,reference:input.reference||null,description:input.description,ledgerAccountCode:input.type==="CASH_IN"?null:input.ledgerAccountCode}});
      await postJournalEntry(tx,{
        organizationId:session.company.id,sourceType:"CASH_MOVEMENT",sourceId:entry.id,
        reference:"JRN-CASH-"+entry.id.slice(-12),description:input.description,
        entryDate:entry.createdAt,
        lines:input.type==="CASH_IN"?[
          {accountCode:"571",debit:input.amount,credit:0,label:"Entrée diverse de caisse"},
          {accountCode:"471",debit:0,credit:input.amount,label:input.description},
        ]:[
          {accountCode:input.ledgerAccountCode,debit:input.amount,credit:0,label:input.description},
          {accountCode:"571",debit:0,credit:input.amount,label:"Sortie de caisse"},
        ],
      });
      await tx.auditLog.create({data:{organizationId:session.company.id,actorUserId:session.user.id,action:"CASH_TRANSACTION_CREATED",resource:"CashTransaction",resourceId:entry.id,metadata:{type:input.type,amount:input.amount,method:input.method}}});
      return {action:"recorded",id:entry.id};
    },{isolationLevel:"Serializable",maxWait:10_000,timeout:15_000});
    return NextResponse.json({success:true,...result},{status:result.action==="opened"?201:200,headers:{"Cache-Control":"no-store"}});
  }catch(error){
    const message=error instanceof Error?error.message:"";
    if(message==="SESSION_ALREADY_OPEN")return NextResponse.json({error:"Une session de caisse est déjà ouverte."},{status:409});
    if(message==="SESSION_NOT_OPEN")return NextResponse.json({error:"Ouvrez une session de caisse avant cette opération."},{status:409});
    if(message==="SESSION_CHANGED")return NextResponse.json({error:"La session a déjà été clôturée."},{status:409});
    if(input.action==="open"&&typeof error==="object"&&error!==null&&"code" in error&&(error.code==="P2002"||error.code==="P2034"))return NextResponse.json({error:"Une autre session de caisse vient d’être ouverte pour cette entreprise."},{status:409});
    return NextResponse.json({error:"Opération de caisse impossible."},{status:503});
  }
}
