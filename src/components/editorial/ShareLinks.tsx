export function ShareLinks({ title, url, className = "", linkClassName = "text-navy" }: { title: string; url: string; className?: string; linkClassName?: string }) {
  const link = `underline ${linkClassName}`;
  return (
    <aside className={`text-sm ${className}`}>
      <p className="mb-2 opacity-75">Compartilhar</p>
      <div className="flex flex-wrap gap-4">
        <a className={link} href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} rel="noopener noreferrer" target="_blank">LinkedIn</a>
        <a className={link} href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`} rel="noopener noreferrer" target="_blank">WhatsApp</a>
        <a className={link} href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`}>E-mail</a>
      </div>
    </aside>
  );
}
