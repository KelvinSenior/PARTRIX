import { NextResponse } from "next/server";
import { getCurrentTenantUser } from "@/lib/tenant";

export async function GET() {
  const user = await getCurrentTenantUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json(
    { user: { id: user.id, email: user.email, name: user.name, role: user.role, organizationId: user.organizationId } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
