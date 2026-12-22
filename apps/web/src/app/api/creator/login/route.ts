import {createHmac,timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {z} from "zod";
import {prisma} from "../../../../server/infrastructure/prisma";
import {verifyPassword} from "../../../../server/auth/password";
export const runtime="nodejs";
const schema=z.object({email:z.string().email().max(254),password:z.string().min(1).max(256)}).strict();
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 const email=process.env.DTECH_CREATOR_EMAIL,bootstrap=process.env.DTECH_CREATOR_PASSWORD_HASH;
 if(!email||!bootstrap)return NextResponse.json({error:"Compte créateur non configuré."},{status:503});
 let input:z.infer<typeof schema>;try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Identifiants invalides."},{status:400})}
 if(input.email.toLowerCase()!==email.toLowerCase())return NextResponse.json({error:"Identifiants incorrects."},{status:401});
 let rows:Array<{passwordHash:string}>=[];try{rows=await prisma.$queryRawUnsafe<Array<{passwordHash:string}>>("SELECT \"passwordHash\" FROM \"CreatorAccount\" WHERE \"id\"=$1 LIMIT 1","primary")}catch{return NextResponse.json({error:"Stockage du compte créateur indisponible."},{status:503})}
 const stored=rows[0]?.passwordHash||bootstrap;if(!verifyPassword(input.password,stored))return NextResponse.json({error:"Identifiants incorrects."},{status:401});
 if(!rows[0])await prisma.$executeRawUnsafe("INSERT INTO \"CreatorAccount\" (\"id\",\"email\",\"passwordHash\",\"updatedAt\") VALUES ($1,$2,$3,now()) ON CONFLICT (\"id\") DO NOTHING","primary",email,bootstrap);
 const exp=Date.now()+3600000,payload=email+"."+exp,signature=createHmac("sha256",stored).update(payload).digest("hex");
 const response=NextResponse.json({authenticated:true,email});response.cookies.set("boutika_creator",payload+"."+signature,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/api/creator",maxAge:3600});return response;
}