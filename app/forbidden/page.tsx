import Link from "next/link";
import { ru } from "@/messages/ru";

export default function Forbidden() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <p role="alert">{ru.errors.forbidden}</p>
      <Link href="/home" className="mt-4 inline-block text-accent underline">
        {ru.nav.schedule}
      </Link>
    </main>
  );
}
