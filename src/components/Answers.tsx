import type { Agent } from "../lib/api";
import { L } from "../lib/words";
import { canPress, deskLink } from "../../kit/people.ts";
import { pressable, type Ask } from "../../kit/screen.ts";

/** A question's answers as buttons, or the reason why one press cannot answer it. */
export function Answers({ agent, ask, read, busy, onAnswer }: {
  agent: Agent;
  ask: Ask | undefined;
  /** Whether its screen has been read at all yet. */
  read: boolean;
  /** The digit that is on its way. */
  busy: string | undefined;
  onAnswer: (digit: string) => void;
}) {
  const options = ask && canPress(agent) ? pressable(ask) : [];
  if (options.length) {
    return (
      <span className="answers" role="group" aria-label={L(`Answers for ${agent.title}`, `คำตอบสำหรับ ${agent.title}`)}>
        {options.map(option => (
          <button key={option.n} type="button" disabled={!!busy} data-busy={busy === option.n || undefined}
            onClick={() => onAnswer(option.n)}>
            <kbd>{option.n}</kbd> <span>{option.words}</span>
          </button>
        ))}
      </span>
    );
  }
  const desk = agent.readOnly ? deskLink(agent) : null;
  if (desk) return <span className="answers"><DeskButton link={desk} agent={agent} /></span>;
  return (
    <span className="answers answers-none">
      {agent.readOnly ? L(`Answer it on ${agent.host ?? "its own computer"}.`, `ตอบที่เครื่อง ${agent.host ?? "ของมันเอง"}`)
        : !read ? L("Reading its question…", "กำลังอ่านคำถาม…")
          : ask?.boxes ? L("Several answers to tick. Answer it in its own window.", "ต้องติ๊กหลายข้อ ตอบในหน้าต่างของมันเอง")
            : !canPress(agent) ? L(`Answer it in its own window: digits were only tried with Claude Code, not with ${agent.agent}.`, `ตอบในหน้าต่างของมันเอง: การกดเลขลองแล้วกับ Claude Code เท่านั้น ยังไม่ได้ลองกับ ${agent.agent}`)
              : ask && !ask.whole ? L("Its question is longer than its screen. Answer it in its own window.", "คำถามยาวกว่าหน้าจอของมัน ตอบในหน้าต่างของมันเอง")
                : L("Answer it in its own window.", "ตอบในหน้าต่างของมันเอง")}
    </span>
  );
}

/** Oracle Desk knows all computers: it brings that very chat to the front. */
export function DeskButton({ link, agent }: { link: string; agent: Agent }) {
  return <a className="desk" href={link} aria-label={L(`Open ${agent.title} in Oracle Desk`, `เปิด ${agent.title} ใน Oracle Desk`)}>{L("Open in Oracle Desk", "เปิดใน Oracle Desk")}</a>;
}
