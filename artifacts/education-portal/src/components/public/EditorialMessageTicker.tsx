import { memo } from 'react';

import { editorialMessageTicker } from '@/content/homepage';

export const EditorialMessageTicker = memo(function EditorialMessageTicker() {
  const { label, text } = editorialMessageTicker;
  const chunks = [text, text];

  return (
    <section className="editorial-message-ticker" aria-label={label}>
      <div className="editorial-message-ticker__inner">
        <p className="editorial-message-ticker__label">{label}</p>
        <div className="editorial-message-ticker__scroll">
          <p className="editorial-message-ticker__sr-only">{text}</p>
          <div className="editorial-message-ticker__viewport">
            <div className="editorial-message-ticker__track" aria-hidden="true">
              {chunks.map((chunk, index) => (
                <span className="editorial-message-ticker__chunk" key={index}>
                  {chunk}
                  <span className="editorial-message-ticker__sep" aria-hidden="true">
                    ◆
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
