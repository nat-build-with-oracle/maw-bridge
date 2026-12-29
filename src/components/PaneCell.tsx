// The cell is a miniature of the real pane, not a cropped tail of it. The text
// is laid out at true terminal metrics — 80 columns — inside a fixed box, then
// the whole box is scaled down to the square. At that size the words are not
// readable and are not meant to be: what carries is the shape of the output,
// which is how you tell a pane that is building from one that is waiting.
// The row opens it.

const CONTENT_WIDTH = 440; // px, ≈80 columns at the inner font size
const CONTENT_HEIGHT = 300;
const LINES = 24;

export function PaneCell({ preview }: { preview: string | undefined }) {
  const body = (preview ?? "").replace(/\s+$/, "").split("\n").slice(-LINES).join("\n");
  return (
    <span
      className="pane-cell"
      aria-hidden="true"
      style={{
        // Anchored bottom-left so the newest line is always the one against the
        // edge, exactly as in the terminal it mirrors.
        ["--pane-w" as string]: `${CONTENT_WIDTH}px`,
        ["--pane-h" as string]: `${CONTENT_HEIGHT}px`,
      }}
    >
      {body && <span className="pane-scale">{body}</span>}
    </span>
  );
}
