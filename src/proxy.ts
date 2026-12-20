import { NextResponse, type NextRequest } from "next/server";
import { getNeonAuth } from "@/lib/auth/server";

const protectedPrefixes: string[] = [];

function isProtectedPath(pathname: string) {
  return protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const origin = request.headers.get("origin");
  if (
    origin &&
    ["/api/progress", "/api/ai-coach", "/api/hub-summary", "/api/hub-transfer"].includes(pathname) &&
    (origin === "capacitor://localhost" || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
  ) {
    const response = request.method === "OPTIONS"
      ? new NextResponse(null, { status: 204 })
      : NextResponse.next();
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    response.headers.append("Vary", "Origin");
    return response;
  }

  const hasSessionVerifier = request.nextUrl.searchParams.has("neon_auth_session_verifier");
  if (!hasSessionVerifier && !isProtectedPath(pathname)) {
    return NextResponse.next();
  }

  const auth = getNeonAuth();
  if (!auth) return NextResponse.next();

  return auth.middleware({ loginUrl: "/auth" })(request);
}

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
