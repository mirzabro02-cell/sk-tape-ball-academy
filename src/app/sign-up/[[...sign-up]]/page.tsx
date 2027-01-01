import { SignUp } from '@clerk/nextjs';

export default function SignUpPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] items-center justify-center px-4 py-12">
      <SignUp />
    </div>
  );
}
