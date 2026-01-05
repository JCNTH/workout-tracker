import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Routes that require authentication
const protectedRoutes = ["/dashboard", "/weight", "/nutrition", "/workouts", "/progress", "/split", "/profile"];

// Routes that should redirect to dashboard if already authenticated
const authRoutes = ["/login", "/signup"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Check for Supabase auth token in cookies
  // Note: This is a simplified check. In production, you'd want to verify the token
  const hasAuthCookie = request.cookies.has("sb-access-token") || 
                        request.cookies.get("supabase-auth-token") !== undefined ||
                        // Check for the auth token in Supabase's default cookie format
                        Array.from(request.cookies.getAll()).some(
                          (cookie) => cookie.name.includes("sb-") && cookie.name.includes("-auth-token")
                        );

  // Check if the route is protected
  const isProtectedRoute = protectedRoutes.some((route) => pathname.startsWith(route));
  const isAuthRoute = authRoutes.some((route) => pathname === route);

  // For now, allow all routes since we check auth client-side
  // In production, you'd want to implement proper server-side auth checking
  
  // Redirect logic can be enhanced with actual token validation
  // For now, we'll handle this client-side in the dashboard layout

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     * - api routes
     */
    "/((?!_next/static|_next/image|favicon.ico|public|api).*)",
  ],
};

