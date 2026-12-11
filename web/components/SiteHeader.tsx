import Link from "next/link";

const NAV = [
  { href: "/candidates", label: "Candidates" },
  { href: "/model", label: "Model" },
  { href: "/about", label: "About" },
];

export default function SiteHeader() {
  return (
    <header className="border-b border-border">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <Link href="/" className="inline-flex min-h-11 items-center text-xl font-bold text-text">
          ExoRank
        </Link>
        <ul className="flex gap-1">
          {NAV.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="inline-flex min-h-11 min-w-11 items-center justify-center px-3 text-sm font-medium">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
