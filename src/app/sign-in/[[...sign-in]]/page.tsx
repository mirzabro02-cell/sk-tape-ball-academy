import { SignIn } from '@clerk/nextjs';

export default function SignInPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] items-center justify-center px-4 py-12">
      <SignIn />
    </div>
  );
}
