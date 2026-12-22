import {randomBytes,createHash,createHmac,timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {z} from "zod";
import {prisma} from "../../../../server/infrastructure/prisma";
export const runtime="nodejs";
const schema=z.object({duration:z.enum(["24h","48h","1y","5y","indefinite"])}).strict();
async function authorized(request:NextRequest){const token=request.cookies.get("boutika_creator")?.value;if(!token)return false;const parts=token.split(".");if(parts.length!==3)return false;const[email,exp,sig]=parts;if(email!==process.env.DTECH_CREATOR_EMAIL||!/^\\d+$/.test(exp)||Number(exp)<Date.now())return false;const rows=await prisma.$queryRawUnsafe<Array<{passwordHash:string}>>("SELECT \"passwordHash\" FROM \"CreatorAccount\" WHERE \"id\"=$1 LIMIT 1","primary");if(!rows[0])return false;const expected=createHmac("sha256",rows[0].passwordHash).update(email+"."+exp).digest("hex"),a=Buffer.from(sig),b=Buffer.from(expected);return a.length===b.length&&timingSafeEqual(a,b)}
export async function POST(request:NextRequest){
 if(!await authorized(request))return NextResponse.json({error:"Session créateur expirée. Reconnectez-vous."},{status:401});
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Origine non autorisée."},{status:403});
 let input:z.infer<typeof schema>;try{input=schema.parse(await request.json())}catch{return NextResponse.json({error:"Durée de licence invalide."},{status:400})}
 const raw="BTA-"+randomBytes(3).toString("hex").toUpperCase()+"-"+randomBytes(3).toString("hex").toUpperCase()+"-"+randomBytes(3).toString("hex").toUpperCase();
 const expiresAt=input.duration==="indefinite"?null:new Date(Date.now()+({"24h":86400000,"48h":172800000,"1y":365*86400000,"5y":5*365*86400000}[input.duration]));
 await prisma.license.create({data:{keyHash:createHash("sha256").update(raw).digest("hex"),status:"PENDING",expiresAt}});return NextResponse.json({created:true,licenseKey:raw,duration:input.duration,expiresAt:expiresAt?.toISOString()??null});
}