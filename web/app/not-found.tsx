import Link from "next/link";
import NotFoundMessage from "@/components/NotFoundMessage";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-4 py-8 text-center">
      <NotFoundMessage />
      <form action="/candidates" role="search" className="flex gap-2">
        <label htmlFor="koi-search" className="sr-only">
          Search by KOI number
        </label>
        <input id="koi-search" name="q" className="input" placeholder="Search by KOI, e.g. K00752" maxLength={20} />
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>
      <p>
        <Link href="/candidates">Back to all candidates</Link>
      </p>
    </div>
  );
}
