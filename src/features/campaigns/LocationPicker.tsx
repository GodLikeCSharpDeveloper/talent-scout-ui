import { useEffect, useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useApp } from '../../app/context';
import { t } from '../../i18n';
export interface LocationChoice {
  id: string;
  name: string;
}
export function LocationPicker({
  initialName = '',
  initialId = null,
  connectionId = '',
}: {
  initialName?: string;
  initialId?: string | null;
  connectionId?: string;
}) {
  const { api } = useApp();
  const id = useId();
  const [value, setValue] = useState(initialName);
  const [selectedId, setSelectedId] = useState(initialId);
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value.trim()), 300);
    return () => clearTimeout(timer);
  }, [value]);
  const query = useQuery({
    queryKey: ['locations', debounced, connectionId],
    enabled: open && debounced.length >= 2 && !selectedId,
    staleTime: 86_400_000,
    queryFn: () =>
      api<LocationChoice[]>(
        `/api/integrations/linkedin/locations?query=${encodeURIComponent(debounced)}${connectionId ? `&connectionId=${encodeURIComponent(connectionId)}` : ''}`,
      ),
  });
  const choices = debounced === value.trim() ? (query.data ?? []) : [];
  const choose = (choice: LocationChoice) => {
    setValue(choice.name);
    setSelectedId(choice.id);
    setOpen(false);
  };
  return (
    <div className="location-picker">
      <label htmlFor={id}>{t('Location')}</label>
      <input
        id={id}
        aria-label={t('Location')}
        name="location"
        required
        maxLength={300}
        value={value}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && choices.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && choices[active] ? `${id}-${active}` : undefined}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setValue(event.target.value);
          setSelectedId(null);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          }
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
            setActive((index) => Math.max(0, Math.min(index + 1, choices.length - 1)));
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((index) => Math.max(0, index - 1));
          }
          if (event.key === 'Enter' && open && choices[active]) {
            event.preventDefault();
            choose(choices[active]);
          }
        }}
      />
      <input type="hidden" name="locationId" value={selectedId ?? ''} />
      {open && !selectedId && value.trim().length >= 2 && (
        <div className="location-results" id={`${id}-list`} role="listbox">
          {query.isFetching || debounced !== value.trim() ? (
            <p>{t('Loading…')}</p>
          ) : query.error ? (
            <p role="alert">{t(query.error.message)}</p>
          ) : choices.length ? (
            choices.map((choice, index) => (
              <div
                key={choice.id}
                id={`${id}-${index}`}
                role="option"
                aria-selected={index === active}
                onPointerMove={() => setActive(index)}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(choice)}
              >
                {choice.name}
              </div>
            ))
          ) : (
            <p>{t('No locations found. Try a country or city name.')}</p>
          )}
        </div>
      )}
      <span className="field-hint">
        {t('Type a country or city and choose a LinkedIn location.')}
      </span>
    </div>
  );
}
