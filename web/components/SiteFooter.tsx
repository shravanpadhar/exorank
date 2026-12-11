import { CITATION, DISCLAIMER, LINKS } from "@/lib/site";

export default function SiteFooter() {
  const links = [
    { label: "GitHub", href: LINKS.github },
    { label: "Kaggle", href: LINKS.kaggle },
    { label: "LinkedIn", href: LINKS.linkedin },
  ].filter((l) => l.href);

  return (
    <footer className="border-t border-border">
      <div className="mx-auto max-w-6xl space-y-3 px-4 py-6 text-sm text-muted">
        <p className="font-medium text-text">{DISCLAIMER}</p>
        <p>{CITATION}</p>
        {links.length > 0 && (
          <ul className="flex gap-4">
            {links.map((l) => (
              <li key={l.label}>
                <a href={l.href} rel="noopener noreferrer" target="_blank" className="inline-flex min-h-11 items-center">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </footer>
  );
}
