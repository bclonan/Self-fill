import { registerSelfFillStylePack } from "@selffill/elements";

const workbenchFieldCss = `
  :host {
    display: block;
    color: #172033;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  [part~="field"] {
    display: grid;
    gap: 6px;
  }
  [part~="label"] {
    font-weight: 650;
    font-size: 13px;
    line-height: 1.25;
  }
  [part~="description"] {
    color: #334155;
    font-size: 12px;
    line-height: 1.35;
  }
  [part~="warning"] {
    color: #5f3b00;
    font-size: 12px;
    line-height: 1.35;
  }
  [part~="control"] {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
    align-items: stretch;
  }
  [part~="input"] {
    width: 100%;
    min-height: 40px;
    box-sizing: border-box;
    border: 1px solid #b6c4d7;
    border-radius: 6px;
    background: #ffffff;
    color: #172033;
    padding: 8px 10px;
    font: inherit;
  }
  [part~="checkbox"] {
    width: 22px;
    min-height: 22px;
    align-self: center;
  }
  [part~="textarea"] {
    min-height: 76px;
    resize: vertical;
  }
  [part~="button"] {
    border: 1px solid #94a3b8;
    border-radius: 6px;
    background: #f8fafc;
    color: #172033;
    font: inherit;
    font-weight: 650;
    padding: 0 10px;
    cursor: pointer;
    min-width: 0;
  }
  [part~="input"]:focus-visible,
  [part~="button"]:focus-visible {
    outline: 3px solid #1d4ed8;
    outline-offset: 2px;
  }
  [part~="error"] {
    min-height: 16px;
    color: #7f1d1d;
    font-size: 12px;
    font-weight: 650;
  }
  @media (max-width: 560px) {
    [part~="control"] {
      grid-template-columns: 1fr;
    }
    [part~="button"] {
      min-height: 38px;
      width: 100%;
    }
  }
`;

const workbenchFormCss = `
  :host {
    display: block;
    border: 1px solid #c7d2e4;
    border-radius: 8px;
    background: #ffffff;
    color: #172033;
    overflow: hidden;
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  [part~="header"],
  [part~="actions"] {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    align-items: center;
    padding: 14px 16px;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
  }
  [part~="actions"] {
    justify-content: flex-end;
    flex-wrap: wrap;
    border-top: 1px solid #e2e8f0;
    border-bottom: 0;
  }
  [part~="title"] {
    margin: 0;
    font-size: 16px;
    line-height: 1.25;
  }
  [part~="meta"] {
    margin: 4px 0 0;
    color: #334155;
    font-size: 12px;
  }
  [part~="content"] {
    display: grid;
    gap: 14px;
    padding: 16px;
  }
  [part~="button"] {
    min-height: 36px;
    border: 1px solid #94a3b8;
    border-radius: 6px;
    background: #ffffff;
    color: #172033;
    padding: 0 12px;
    font: inherit;
    font-weight: 650;
    cursor: pointer;
    min-width: 0;
  }
  [part~="submit-button"] {
    background: #064e3b;
    color: #ffffff;
    border-color: #064e3b;
  }
  [part~="button"]:focus-visible {
    outline: 3px solid #1d4ed8;
    outline-offset: 2px;
  }
  @media (max-width: 560px) {
    [part~="header"],
    [part~="actions"] {
      align-items: stretch;
      flex-direction: column;
      padding: 12px;
    }
    [part~="content"] {
      padding: 12px;
    }
    [part~="button"] {
      width: 100%;
    }
  }
`;

const compactFieldCss = `
  :host {
    display: block;
    color: #1e293b;
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  [part~="field"] {
    display: grid;
    grid-template-columns: minmax(110px, 0.34fr) minmax(0, 0.66fr);
    gap: 8px;
    align-items: center;
  }
  [part~="label"] {
    font-weight: 650;
    font-size: 12px;
  }
  [part~="description"] {
    display: none;
  }
  [part~="warning"] {
    grid-column: 2;
    color: #5f3b00;
    font-size: 11px;
  }
  [part~="control"] {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 48px;
    gap: 6px;
  }
  [part~="input"] {
    min-width: 0;
    min-height: 32px;
    box-sizing: border-box;
    border: 1px solid #94a3b8;
    border-radius: 4px;
    padding: 5px 7px;
    font: inherit;
  }
  [part~="textarea"] {
    min-height: 54px;
  }
  [part~="button"] {
    border: 1px solid #94a3b8;
    border-radius: 4px;
    background: #ffffff;
    font: inherit;
    font-size: 12px;
    font-weight: 650;
    cursor: pointer;
    min-width: 0;
  }
  [part~="input"]:focus-visible,
  [part~="button"]:focus-visible {
    outline: 3px solid #1d4ed8;
    outline-offset: 2px;
  }
  [part~="error"] {
    grid-column: 2;
    color: #7f1d1d;
    font-size: 11px;
    font-weight: 650;
  }
  @media (max-width: 640px) {
    [part~="field"] {
      grid-template-columns: 1fr;
    }
    [part~="control"] {
      grid-template-columns: 1fr;
    }
    [part~="button"] {
      min-height: 34px;
      width: 100%;
    }
    [part~="error"] {
      grid-column: auto;
    }
    [part~="warning"] {
      grid-column: auto;
    }
  }
`;

const compactFormCss = `
  :host {
    display: block;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  [part~="header"],
  [part~="actions"] {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 12px;
    border-bottom: 1px solid #e2e8f0;
  }
  [part~="actions"] {
    justify-content: flex-end;
    flex-wrap: wrap;
    border-top: 1px solid #e2e8f0;
    border-bottom: 0;
  }
  [part~="title"] {
    margin: 0;
    font-size: 14px;
  }
  [part~="meta"] {
    display: none;
  }
  [part~="content"] {
    display: grid;
    gap: 9px;
    padding: 12px;
  }
  [part~="button"] {
    min-height: 32px;
    border: 1px solid #94a3b8;
    border-radius: 4px;
    background: #ffffff;
    padding: 0 10px;
    font: inherit;
    font-size: 12px;
    font-weight: 650;
    cursor: pointer;
    min-width: 0;
  }
  [part~="submit-button"] {
    background: #1e3a8a;
    border-color: #1e3a8a;
    color: #ffffff;
  }
  [part~="button"]:focus-visible {
    outline: 3px solid #1d4ed8;
    outline-offset: 2px;
  }
  @media (max-width: 640px) {
    [part~="header"],
    [part~="actions"] {
      align-items: stretch;
      flex-direction: column;
    }
    [part~="content"] {
      padding: 10px;
    }
    [part~="button"] {
      width: 100%;
    }
  }
`;

const contrastFieldCss = `
  :host {
    display: block;
    color: #000000;
    font-family: Arial, sans-serif;
  }
  [part~="field"] {
    display: grid;
    gap: 8px;
  }
  [part~="label"] {
    font-weight: 700;
  }
  [part~="description"] {
    color: #000000;
  }
  [part~="warning"] {
    color: #000000;
    font-weight: 700;
  }
  [part~="control"] {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
  }
  [part~="input"] {
    width: 100%;
    min-height: 44px;
    box-sizing: border-box;
    border: 2px solid #000000;
    border-radius: 0;
    background: #ffffff;
    color: #000000;
    padding: 8px;
    font: inherit;
  }
  [part~="button"] {
    min-height: 44px;
    border: 2px solid #000000;
    border-radius: 0;
    background: #ffff00;
    color: #000000;
    padding: 0 12px;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    min-width: 0;
  }
  [part~="input"]:focus-visible,
  [part~="button"]:focus-visible {
    outline: 4px solid #0000ff;
    outline-offset: 2px;
  }
  [part~="error"] {
    color: #b00000;
    font-weight: 700;
  }
  @media (max-width: 560px) {
    [part~="control"] {
      grid-template-columns: 1fr;
    }
    [part~="button"] {
      width: 100%;
    }
  }
`;

const contrastFormCss = `
  :host {
    display: block;
    border: 2px solid #000000;
    background: #ffffff;
    color: #000000;
    font-family: Arial, sans-serif;
  }
  [part~="header"],
  [part~="actions"] {
    padding: 14px;
    border-bottom: 2px solid #000000;
    background: #ffffff;
  }
  [part~="actions"] {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    border-top: 2px solid #000000;
    border-bottom: 0;
  }
  [part~="title"] {
    margin: 0;
    font-size: 18px;
  }
  [part~="meta"] {
    margin: 4px 0 0;
  }
  [part~="content"] {
    display: grid;
    gap: 16px;
    padding: 14px;
  }
  [part~="button"] {
    min-height: 44px;
    border: 2px solid #000000;
    border-radius: 0;
    background: #ffffff;
    color: #000000;
    padding: 0 12px;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    min-width: 0;
  }
  [part~="button"]:focus-visible {
    outline: 4px solid #0000ff;
    outline-offset: 2px;
  }
  [part~="submit-button"] {
    background: #ffff00;
  }
  @media (max-width: 560px) {
    [part~="header"],
    [part~="actions"] {
      padding: 12px;
    }
    [part~="actions"] {
      flex-direction: column;
      align-items: stretch;
    }
    [part~="button"] {
      width: 100%;
    }
  }
`;

const documentCss = `
  html[data-sf-style-pack="workbench"] .native-block {
    border-color: #d7dee9;
    background: #fbfdff;
  }
  html[data-sf-style-pack="compact"] .native-block {
    gap: 8px;
    border-radius: 0;
    padding: 10px;
  }
  html[data-sf-style-pack="compact"] .native-block input,
  html[data-sf-style-pack="compact"] .native-block textarea,
  html[data-sf-style-pack="compact"] .native-block select {
    min-height: 32px;
    border-radius: 4px;
    padding: 5px 7px;
  }
  html[data-sf-style-pack="contrast"] .native-block {
    border: 2px solid #000000;
    border-radius: 0;
    background: #ffffff;
  }
  html[data-sf-style-pack="contrast"] .native-block input,
  html[data-sf-style-pack="contrast"] .native-block textarea,
  html[data-sf-style-pack="contrast"] .native-block select {
    min-height: 44px;
    border: 2px solid #000000;
    border-radius: 0;
    color: #000000;
    background: #ffffff;
  }
  @media (max-width: 640px) {
    html[data-sf-style-pack] .native-block {
      padding: 10px;
    }
    html[data-sf-style-pack] .native-inline {
      grid-template-columns: 20px minmax(0, 1fr);
    }
  }
`;

export function registerDemoStylePacks(): void {
  registerSelfFillStylePack({
    name: "workbench",
    label: "Workbench",
    fieldCss: workbenchFieldCss,
    formCss: workbenchFormCss,
    documentCss
  });
  registerSelfFillStylePack({
    name: "compact",
    label: "Compact",
    fieldCss: compactFieldCss,
    formCss: compactFormCss,
    documentCss
  });
  registerSelfFillStylePack({
    name: "contrast",
    label: "High contrast",
    fieldCss: contrastFieldCss,
    formCss: contrastFormCss,
    documentCss
  });
}
