import { LoginForm } from "./login-form";

export const metadata = { title: "Log in · Reminders" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="flex min-h-[80dvh] flex-col justify-center">
      <div className="mb-8 text-center">
        <div className="text-5xl">⏰</div>
        <h1 className="mt-3 text-2xl font-semibold">Reminders</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Enter your password to continue</p>
      </div>
      <LoginForm next={next} />
    </main>
  );
}
