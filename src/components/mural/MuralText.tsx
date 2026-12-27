import { spans, stanzas } from "@/modules/mural/text";
import "./mural.css";

/** O texto inteiro, verso a verso, como o autor escreveu. */
export function MuralText({ body }: { body: string }) {
  return (
    <div className="mural-text">
      {stanzas(body).map((s, i) => (
        <p key={i}>
          {s.map((l, j) =>
            l.kind === "mark" ? (
              <span key={j} className="mural-mark">{l.text}</span>
            ) : (
              <span key={j} className="mural-verse">
                {spans(l.text).map((p, k) => (p.style === "strong" ? <strong key={k}>{p.text}</strong> : p.style === "em" ? <em key={k}>{p.text}</em> : p.text))}
              </span>
            ),
          )}
        </p>
      ))}
    </div>
  );
}
