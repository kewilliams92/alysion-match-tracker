import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";
import { TextArea } from "@/components/base/textarea/textarea";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { sendSuggestion } from "../../lib/api.js";
import { navigate } from "../../lib/route.jsx";
import PageShell from "./PageShell.jsx";
import ScreenshotPicker from "./ScreenshotPicker.jsx";

const MAX = 2000;
// short labels fit three across on a phone; the longer ones show from tablet width up
const KINDS = {
  bug: { label: "Something's broken", short: "Bug", field: "What happened?", hint: "Be as specific as you can: what you did, what you expected, what happened instead, and whether you were on a phone or a computer." },
  idea: { label: "An idea", short: "Idea", field: "What's your idea?", hint: "Be as specific as you can: what you'd like the tracker to do, and how it would help you." },
  other: { label: "Something else", short: "Other", field: "Your message", hint: "Be as specific as you can." },
};
const sel = "selected:bg-[var(--solid)] selected:text-[var(--on-solid)]";

export default function Suggestions({ user }) {
  const [kind, setKind] = useState("idea");
  const [message, setMessage] = useState("");
  const [contactOk, setContactOk] = useState(false);
  const [images, setImages] = useState([]);
  const [state, setState] = useState({ busy: false, error: "", sent: false });
  const k = KINDS[kind], len = message.trim().length;

  async function submit(e) {
    e.preventDefault();
    if (!len) return;
    setState({ busy: true, error: "", sent: false });
    const r = user?.demo ? { ok: true } : await sendSuggestion({ kind, message: message.trim().slice(0, MAX), contactOk, images: images.map((i) => i.blob), userId: user.id });
    setState({ busy: false, error: r.ok ? "" : r.error, sent: r.ok });
    if (r.ok) { setMessage(""); images.forEach((i) => URL.revokeObjectURL(i.url)); setImages([]); }
  }

  return (
    <PageShell user={user}>
      <h1 className="font-display text-[38px] leading-[1.05] font-bold text-primary md:text-[46px]">Suggestions</h1>
      <p className="m-0 mt-4 text-[20px] leading-relaxed text-secondary [text-wrap:pretty]">
        Found a bug, or have an idea that would make the tracker better? Send it here. Every message gets read.
      </p>

      <div className="mt-8 rounded-xl bg-primary shadow-xs ring-1 ring-secondary">
        <AnimatePresence mode="wait" initial={false}>
          {state.sent ? (
            <motion.div key="sent" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-col items-start gap-3 px-6 py-8" role="status">
              <CheckCircle className="size-8 text-success-primary" aria-hidden="true" />
              <h2 className="font-display text-[26px] leading-tight text-primary">Thanks, it's been sent</h2>
              <p className="m-0 text-[15px] text-tertiary">{user?.demo ? "This is the demo, so nothing was actually sent." : "Thanks for helping make the tracker better."}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button color="secondary" onClick={() => setState({ busy: false, error: "", sent: false })}>Send another</Button>
                <Button color="primary" onClick={() => navigate("/")}>Back to the tracker</Button>
              </div>
            </motion.div>
          ) : (
            <motion.form key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onSubmit={submit} className="grid gap-6 px-6 py-6" noValidate>
              <div>
                <span id="kindLbl" className="mb-1.5 block text-sm font-medium text-secondary">What is it about?</span>
                <ButtonGroup aria-labelledby="kindLbl" className="grid w-full grid-cols-3" selectedKeys={new Set([kind])} disallowEmptySelection
                  onSelectionChange={(keys) => { const v = [...keys][0]; if (v) setKind(String(v)); }}>
                  {Object.entries(KINDS).map(([id, x]) => (
                    <ButtonGroupItem key={id} id={id} aria-label={x.label} className={`min-w-0 justify-center px-2 text-center ${sel}`}>
                      <span className="sm:hidden">{x.short}</span><span className="hidden whitespace-nowrap sm:inline">{x.label}</span>
                    </ButtonGroupItem>
                  ))}
                </ButtonGroup>
              </div>
              <TextArea label={k.field} hint={<span className="flex justify-between gap-3"><span>{k.hint}</span><span className="shrink-0 tabular-nums">{message.length}/{MAX}</span></span>}
                value={message} onChange={(v) => { setMessage(v.slice(0, MAX)); if (state.error) setState((s) => ({ ...s, error: "" })); }} rows={7} isDisabled={!user} aria-label={k.field} />
              <ScreenshotPicker images={images} setImages={setImages} disabled={!user || state.busy} onError={(m) => setState((x) => ({ ...x, error: m }))} />
              <Checkbox isSelected={contactOk} onChange={setContactOk} isDisabled={!user} label="You can email me about this" hint="We'd use the email on your Discord or Google account, only to ask about this message." />
              {state.error && <p role="alert" className="m-0 rounded-lg bg-error-primary px-3 py-2.5 text-sm text-error-primary">{state.error}</p>}
              {user ? (
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" size="lg" color="primary" isLoading={state.busy} isDisabled={state.busy || !len}>Send suggestion</Button>
                  <span className="text-sm text-tertiary">You can send up to 5 a day.</span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3 rounded-lg bg-secondary px-4 py-3">
                  <span className="flex-1 text-sm text-secondary">Sign in to send a suggestion. It keeps out spam.</span>
                  <Button size="md" color="primary" onClick={() => navigate("/")}>Sign in</Button>
                </div>
              )}
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </PageShell>
  );
}
