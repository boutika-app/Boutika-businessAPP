import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {prisma} from "../../../../server/infrastructure/prisma";
import {hashSessionToken} from "../../../../server/auth/password";
export const runtime="nodejs";
export async function GET(){
 const token=(await cookies()).get("boutika_session")?.value;
 if(!token)return NextResponse.json({authenticated:false},{status:401});
 const session=await prisma.session.findUnique({where:{tokenHash:hashSessionToken(token)},include:{user:{include:{organization:true}}}});
 if(!session||session.expiresAt<=new Date()||session.user.status!=="ACTIVE")return NextResponse.json({authenticated:false},{status:401});
 return NextResponse.json({authenticated:true,user:{id:session.user.id,fullName:session.user.fullName,username:session.user.username},company:{id:session.user.organization.id,name:session.user.organization.name,logoUrl:session.user.organization.logoUrl}});
}
