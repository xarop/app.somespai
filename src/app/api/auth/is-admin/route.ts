import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { isAdmin: false },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const adminEmail =
      process.env.ADMIN_EMAIL || process.env.NEXT_PUBLIC_ADMIN_EMAIL;
    if (
      adminEmail &&
      user.email?.toLowerCase() === adminEmail.toLowerCase()
    ) {
      return NextResponse.json(
        { isAdmin: true },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .maybeSingle();

    return NextResponse.json(
      { isAdmin: Boolean(profile?.is_admin) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { isAdmin: false },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
