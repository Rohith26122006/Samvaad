import { clerkMiddleware } from "@clerk/nextjs/server";

// Allow up to 60s clock skew so short-lived Clerk session tokens don't flap
// across client/server boundaries during navigation; pages, layouts, actions,
// and API routes enforce resource-based authentication and role checks directly.
export default clerkMiddleware({
  clockSkewInMs: 60_000,
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
