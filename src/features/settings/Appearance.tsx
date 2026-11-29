import { useState } from 'react';
import { Select } from '../../components/Select';
import { useTranslation } from 'react-i18next';
import { Languages, Monitor, Moon, Sun } from 'lucide-react';
import { setPreferences, usePreferences, type Language, type Theme } from '../../preferences/store';
export function AppearanceSettings() {
  const preferences = usePreferences();
  const { t } = useTranslation();
  const [error, setError] = useState('');
  async function update(patch: Parameters<typeof setPreferences>[0]) {
    try {
      await setPreferences(patch);
      setError('');
    } catch {
      setError(t('Could not save preferences. Please try again.'));
    }
  }
  return (
    <section className="panel appearance-panel">
      <div className="panel-heading">
        <h2>{t('Language and appearance')}</h2>
      </div>
      <div className="appearance-content">
        <label>
          <span className="section-title">
            <Languages size={17} />
            {t('Interface language')}
          </span>
          <Select
            aria-label={t('Interface language')}
            value={preferences.language}
            onValueChange={value => void update({ language: value as Language })}
            options={[
              { value: 'en', label: 'English' },
              { value: 'uk', label: 'Українська' },
              { value: 'ru', label: 'Русский' },
            ]}
          />
        </label>
        <fieldset>
          <legend>{t('Theme')}</legend>
          <div className="theme-options">
            {(
              [
                { value: 'system', label: 'Device theme', icon: Monitor },
                { value: 'light', label: 'Light', icon: Sun },
                { value: 'dark', label: 'Dark', icon: Moon },
              ] as const
            ).map(({ value, label, icon: Icon }) => (
              <label className={preferences.theme === value ? 'chosen' : ''} key={value}>
                <input
                  type="radio"
                  name="theme"
                  value={value}
                  checked={preferences.theme === value}
                  onChange={() => void update({ theme: value as Theme })}
                />
                <Icon size={16} />
                {t(label)}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
    </section>
  );
}
