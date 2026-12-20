import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";

const isAuthRoute = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)"]);
const isPublicRoute = createRouteMatcher([
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/__clerk(.*)",
]);

const clerkConfigured = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
);

const protectRoutes = clerkMiddleware(async (auth, request: NextRequest) => {
  if (isPublicRoute(request)) {
    if (isAuthRoute(request)) {
      const { userId } = await auth();
      if (userId) {
        return NextResponse.redirect(new URL("/", request.url));
      }
    }
    return;
  }

  const { userId } = await auth();
  if (!userId) {
    const signInUrl = new URL("/sign-in", request.url);
    const target = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    if (target && target !== "/") {
      signInUrl.searchParams.set("redirect_url", target);
    }
    return NextResponse.redirect(signInUrl);
  }
});

const passThrough = () => NextResponse.next();

export default clerkConfigured ? protectRoutes : passThrough;

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
    // Always run for Clerk's frontend API proxy routes
    "/__clerk/(.*)",
  ],
};
