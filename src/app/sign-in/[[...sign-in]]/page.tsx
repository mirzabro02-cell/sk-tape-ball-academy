import { SignIn } from '@clerk/nextjs';

export default function SignInPage() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <div className="mx-auto flex min-h-[60vh] items-center justify-center px-4 py-12 text-center">
        <p className="text-muted-foreground">Sign-in is not configured yet. Add Clerk keys to enable authentication.</p>
      </div>
    );
  }
  return (
    <div className="mx-auto flex min-h-[60vh] items-center justify-center px-4 py-12">
      <SignIn />
    </div>
  );
}
