import { ArrowLeft, Check, MoonStar, Settings2, Sun } from "lucide-react";
import { useState } from "react";
import { ConnectionsView } from "./ConnectionsView";
import { useLocale } from "../LocaleContext";
import { SUPPORTED_LOCALES } from "../locales";
import { PREVIEW_CHECKBOX_MODES, type PreviewCheckboxMode } from "../previewCheckboxes";
import { isPreviewWrapWidth, PREVIEW_WRAP_MODES, type PreviewWrap } from "../previewWrap";
import type { Theme } from "../theme";
import type { SettingsSection } from "../types";

type Props = {
  section: SettingsSection;
  theme: Theme;
  onTheme: (theme: Theme) => void;
  previewWrap: PreviewWrap;
  onPreviewWrap: (wrap: PreviewWrap) => void;
  previewCheckboxMode: PreviewCheckboxMode;
  onPreviewCheckboxMode: (mode: PreviewCheckboxMode) => void;
  onClose: () => void;
};

export function SettingsView({ section, theme, onTheme, previewWrap, onPreviewWrap, previewCheckboxMode, onPreviewCheckboxMode, onClose }: Props) {
  const { locale, setLocale, text: uiText } = useLocale();
  const [widthDraft, setWidthDraft] = useState<string | null>(null);
  const wrapText = uiText.settings.previewWrap;
  const sectionLabels = {
    preferences: uiText.sidebar.appearance,
    behavior: uiText.sidebar.behavior,
    connections: uiText.sidebar.connections,
  };
  const themes = [
    { id: "light", ...uiText.settings.themes.light, Icon: Sun },
    { id: "dark", ...uiText.settings.themes.dark, Icon: MoonStar },
  ] satisfies Array<{ id: Theme; label: string; description: string; Icon: typeof Sun }>;

  return <>
    <header className="document-bar settings-document-bar">
      <div className="settings-breadcrumb"><Settings2 size={17} /><strong>{uiText.settings.breadcrumb}</strong><span>/</span><span>{sectionLabels[section]}</span></div>
      <button className="secondary-button settings-back-button" onClick={onClose} aria-label={uiText.settings.backToNote}><ArrowLeft size={16} /><span>{uiText.settings.backToNote}</span></button>
    </header>
    <div className="settings-scroll">
      <section className="settings-page" aria-labelledby="settings-title">
        <div className="settings-intro">
          <h1 id="settings-title">{sectionLabels[section]}</h1>
          <p>{uiText.settings.sectionDescriptions[section]}</p>
        </div>
        {section === "preferences" ? <>
        <section className="settings-section" aria-labelledby="theme-heading">
          <div className="settings-section-heading">
            <div><h2 id="theme-heading">{uiText.settings.themeTitle}</h2><p>{uiText.settings.themeDescription}</p></div>
            <span>{uiText.settings.themes[theme].label}</span>
          </div>
          <div className="theme-options" role="radiogroup" aria-label={uiText.settings.themeGroupLabel}>
            {themes.map(({ id, label, description, Icon }) => {
              const selected = theme === id;
              return <button key={id} className={`theme-option ${selected ? "selected" : ""}`} role="radio" aria-checked={selected} onClick={() => onTheme(id)}>
                <span className={`theme-option-icon ${id}`}><Icon size={21} /></span>
                <span className="theme-option-copy"><strong>{label}</strong><small>{description}</small></span>
                <span className="theme-option-check" aria-hidden="true">{selected ? <Check size={16} /> : null}</span>
              </button>;
            })}
          </div>
        </section>
        <section className="settings-section" aria-labelledby="language-heading">
          <div className="settings-section-heading">
            <div><h2 id="language-heading">{uiText.settings.languageTitle}</h2><p>{uiText.settings.languageDescription}</p></div>
            <span>{uiText.settings.languages[locale].label}</span>
          </div>
          <div className="language-options" role="radiogroup" aria-label={uiText.settings.languageGroupLabel}>
            {SUPPORTED_LOCALES.map((id) => {
              const option = uiText.settings.languages[id];
              const selected = locale === id;
              return <button key={id} className={`language-option ${selected ? "selected" : ""}`} role="radio" aria-checked={selected} onClick={() => setLocale(id)}>
                <span className={`language-option-icon ${id}`}>{id.toUpperCase()}</span>
                <span className="theme-option-copy"><strong>{option.label}</strong><small>{option.description}</small></span>
                <span className="theme-option-check" aria-hidden="true">{selected ? <Check size={16} /> : null}</span>
              </button>;
            })}
          </div>
        </section>
        <section className="settings-section" aria-labelledby="preview-wrap-heading">
          <div className="settings-section-heading">
            <div><h2 id="preview-wrap-heading">{wrapText.title}</h2><p>{wrapText.description}</p></div>
          </div>
          <div className="settings-radio-options" role="radiogroup" aria-labelledby="preview-wrap-heading">
            {PREVIEW_WRAP_MODES.map((mode) => (
              <label key={mode} className={`settings-radio-option ${previewWrap.mode === mode ? "selected" : ""}`}>
                <input type="radio" name="preview-wrap-mode" value={mode} checked={previewWrap.mode === mode}
                  onChange={() => onPreviewWrap({ ...previewWrap, mode })} />
                <span className="theme-option-copy"><strong>{wrapText.modes[mode]}</strong></span>
              </label>
            ))}
          </div>
          {previewWrap.mode === "fixed" ? <label className="preview-wrap-width">
            {wrapText.width}
            <input type="number" min={1} step={1} inputMode="numeric" value={widthDraft ?? previewWrap.width}
              onChange={(event) => {
                const { value, valueAsNumber } = event.currentTarget;
                setWidthDraft(value);
                if (isPreviewWrapWidth(valueAsNumber)) onPreviewWrap({ ...previewWrap, width: valueAsNumber });
              }}
              onBlur={() => setWidthDraft(null)}
            />
          </label> : null}
        </section>
        </> : null}
        {section === "behavior" ?
        <section className="settings-section" aria-labelledby="preview-checkbox-heading">
          <div className="settings-section-heading">
            <div><h2 id="preview-checkbox-heading">{uiText.settings.previewCheckboxTitle}</h2><p>{uiText.settings.previewCheckboxDescription}</p></div>
          </div>
          <div className="settings-radio-options preview-checkbox-options" role="radiogroup" aria-labelledby="preview-checkbox-heading">
            {PREVIEW_CHECKBOX_MODES.map((id) => {
              const option = uiText.settings.previewCheckboxModes[id];
              const selected = previewCheckboxMode === id;
              return <label key={id} className={`settings-radio-option preview-checkbox-option ${selected ? "selected" : ""}`}>
                <input type="radio" name="preview-checkbox-mode" value={id} checked={selected} onChange={() => onPreviewCheckboxMode(id)} />
                <span className="theme-option-copy"><strong>{option.label}</strong><small>{option.description}</small></span>
              </label>;
            })}
          </div>
        </section>
        : null}
        {section === "connections" ? <ConnectionsView /> : null}
      </section>
    </div>
    <footer className="statusbar settings-statusbar"><span className="settings-saved-status"><i />{section === "connections" ? uiText.settings.connectionStorage : uiText.settings.savedAutomatically}</span><span className="status-spacer" /><span>{uiText.settings.currentTheme(uiText.settings.themes[theme].label)}</span><b /><span>{uiText.settings.currentLanguage(uiText.settings.languages[locale].label)}</span></footer>
  </>;
}
