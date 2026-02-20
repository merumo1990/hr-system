import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const token_hash = requestUrl.searchParams.get('token_hash')
  const type = requestUrl.searchParams.get('type')

  if (token_hash && type === 'recovery') {
    // トークンをそのままupdate-passwordページに渡す
    return NextResponse.redirect(
      new URL(`/update-password?token_hash=${token_hash}&type=${type}`, requestUrl.origin)
    )
  }

  return NextResponse.redirect(new URL('/update-password', requestUrl.origin))
}