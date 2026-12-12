import Link from "next/link";

export default function NotFound() {
  return (
    <main className="py-20 text-center">
      <p className="text-lg font-semibold">Not found</p>
      <Link href="/" className="mt-4 inline-block text-sky-600 underline">
        Back to reminders
      </Link>
    </main>
  );
}
