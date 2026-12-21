import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyAccessJwt } from "./lib/tokens";
import jwt from "jsonwebtoken";

// These routes handle their own checks. New users may have no access token yet.
const ACCESS_TOKEN_EXEMPT_ROUTES = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/refreshToken/renew",
  "/api/auth/refreshToken/logout",
  "/api/invite",
];

export function proxy(request: NextRequest): NextResponse {
  const pathname = request.nextUrl.pathname;

  // Match the whole path so a route like /api/invite/history still needs a token.
  if (ACCESS_TOKEN_EXEMPT_ROUTES.includes(pathname)) {
    return NextResponse.next();
  }

  // Other API requests need an access token in the Authorization header.
  if (pathname.startsWith("/api/")) {
    return verifyAccessJwt(request) ?? NextResponse.next();
  }

  const urlPages = ["/dashboard", "/setup", "/staff", "/schedule"];
  const isPageUrl = urlPages.some((page) => pathname.startsWith(page));
  const secret = process.env.JWT_REFRESH_SECRET!;

  // When the browser opens a page, it sends the refresh token in a cookie.
  if (isPageUrl) {
    const refreshToken = request.cookies.get("refreshToken")?.value;

    if (!refreshToken) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    try {
      // This checks the token itself. The renew route checks whether it was cancelled.
      jwt.verify(refreshToken, secret);
    } catch {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard", "/setup", "/staff", "/schedule", "/api/:path*"],
};
