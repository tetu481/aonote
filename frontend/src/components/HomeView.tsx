import { Clock3, FileText, History, House, Pin, RefreshCw } from "lucide-react";
import { useMemo } from "react";
import { useUiText } from "../LocaleContext";
import type { HomePreferences } from "../homePreferences";
import type { FolderNode, NoteSummary } from "../types";

type HomeNote = { note: NoteSummary; path: string; timestamp?: number };

type Props = {
  tree: FolderNode[];
  recent: NoteSummary[];
  preferences: HomePreferences;
  busy: boolean;
  refreshing: boolean;
  onOpenNote: (id: string) => void;
  onRefresh: () => void;
};

export function HomeView({ tree, recent, preferences, busy, refreshing, onOpenNote, onRefresh }: Props) {
  const uiText = useUiText();
  const notes = useMemo(() => {
    const byId = new Map<string, HomeNote>();
    function visit(folders: FolderNode[], parentPath = "") {
      for (const folder of folders) {
        const path = parentPath ? `${parentPath}/${folder.name}` : folder.id === "unfiled" ? uiText.common.unfiled : folder.name;
        for (const note of folder.notes) byId.set(note.id, { note, path: `${path}/${note.filename}` });
        visit(folder.folders, path);
      }
    }
    visit(tree);
    return byId;
  }, [tree, uiText.common.unfiled]);
  const date = useMemo(() => new Intl.DateTimeFormat(uiText.meta.locale, {
    dateStyle: "short",
    timeStyle: "short",
  }), [uiText.meta.locale]);

  function findNote(id: string, timestamp?: number): HomeNote[] {
    const entry = notes.get(id);
    return entry ? [{ ...entry, timestamp }] : [];
  }

  const sections = [
    { id: "pinned", Icon: Pin, title: uiText.home.pinned, empty: uiText.home.pinnedEmpty, entries: preferences.pinned.flatMap((id) => findNote(id)) },
    { id: "opened", Icon: Clock3, title: uiText.home.opened, empty: uiText.home.openedEmpty, entries: preferences.opened.flatMap(({ id, openedAt }) => findNote(id, openedAt)).slice(0, 8) },
    { id: "updated", Icon: History, title: uiText.home.updated, empty: uiText.home.updatedEmpty, entries: recent.flatMap((note) => findNote(note.id, note.updated_at * 1000)).slice(0, 8) },
  ];

  return <div className="home-scroll">
    <div className="home-page">
      <header className="home-heading">
        <h1><House size={25} aria-hidden="true" />{uiText.home.title}</h1>
        <button type="button" className={`icon-button reload-button ${refreshing ? "spinning" : ""}`} onClick={onRefresh} disabled={busy || refreshing} aria-label={uiText.home.refresh} title={uiText.home.refresh}><RefreshCw size={17} /></button>
      </header>
      <div className="home-sections">
        {sections.map(({ id, Icon, title, empty, entries }) => (
          <section className={`home-section home-section-${id}`} key={id} aria-labelledby={`home-${id}-heading`}>
            <h2 id={`home-${id}-heading`}><Icon size={18} aria-hidden="true" />{title}</h2>
            {entries.length ? <ul className="home-notes">
              {entries.map(({ note, path, timestamp }) => (
                <li key={note.id}>
                  <button type="button" className="home-note" disabled={busy} onClick={() => onOpenNote(note.id)}>
                    <FileText size={17} aria-hidden="true" />
                    <span className="home-note-label">
                      <strong data-full-name={note.title}>{note.title}</strong>
                      <small data-full-name={path}>{path}</small>
                    </span>
                    {timestamp !== undefined ? <time dateTime={new Date(timestamp).toISOString()}>{date.format(timestamp)}</time> : null}
                  </button>
                </li>
              ))}
            </ul> : <p className="home-empty">{empty}</p>}
          </section>
        ))}
      </div>
    </div>
  </div>;
}
