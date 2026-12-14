import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { useUiText } from "../LocaleContext";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and HTTP deployments may only support the legacy API.
    const input = document.createElement("textarea");
    const previousFocus = document.activeElement;
    input.value = text;
    input.readOnly = true;
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    try {
      input.select();
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      input.remove();
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    }
  }
}

type Props = { path: string; folderName?: string };

export function CopyPathButton({ path, folderName }: Props) {
  const { app: { toolbar }, sidebar } = useUiText();
  const [feedback, setFeedback] = useState<{ copied: boolean } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 1800);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const copied = feedback?.copied === true;
  const label = feedback?.copied === false ? toolbar.copyFailed
    : folderName ? (copied ? sidebar.copiedFolderPath(folderName) : sidebar.copyFolderPath(folderName))
    : copied ? toolbar.copiedPath : toolbar.copyPath;
  const title = feedback ? (copied ? toolbar.copied : toolbar.copyFailed) : path;
  const size = folderName ? 13 : 16;

  return <button
    type="button"
    className={`icon-button copy-path-button ${copied ? "copied" : ""}`}
    onClick={async () => setFeedback({ copied: await copyText(path) })}
    aria-label={label}
    title={title}
  >{copied ? <Check size={size} aria-hidden="true" /> : <Copy size={size} aria-hidden="true" />}</button>;
}
