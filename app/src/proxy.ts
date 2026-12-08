// src/proxy.ts — Next.js 16 proxy (replaces deprecated middleware)
import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {matcher: ['/dashboard/:path*', '/login']};
