// SaveRefusedNotice.jsx
// A save the browser refuses is shown (docs/items/save-refused-shown.md,
// SR-S1, SR-S2): while the latest save of the recipe, the brewery's figures
// or My ingredients was refused (storage full, site data switched off, a
// private window that blocks it), a notice stays under the header with an
// Export button that downloads the recipe on screen, as the header's Export
// does. App decides when it shows and hands it that Export; this only draws it.
import { colors, radii, tokens } from './shared/styles.js';

export default function SaveRefusedNotice({ onExport }) {
  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', padding: '0.75rem 1.25rem 0' }}>
      <div role="alert" style={noticeStyle}>
        <span style={{ flex: '1 1 16rem' }}>
          Changes are not being saved in this browser. Export the recipe to keep a copy.
        </span>
        <button type="button" onClick={onExport} style={buttonStyle}>
          Export
        </button>
      </div>
    </div>
  );
}

// The design warning's look (amber edge, warning text), as a line that stays.
const noticeStyle = {
  ...tokens.warning,
  margin: 0,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '0.5rem 1rem',
  padding: '0.6rem 0.8rem',
  borderRadius: radii.btn,
};

const buttonStyle = {
  padding: '0.32rem 0.8rem',
  background: colors.cardBg,
  border: `1px solid ${colors.inputBorder}`,
  borderRadius: radii.btn,
  color: colors.textPrimary,
  fontSize: '0.82rem',
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'inherit',
};
