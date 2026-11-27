/**
 * @file SettingsCard.tsx
 * @component SettingsCard
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * @description
 * One card of the settings form: the single card of the old look (same markup as today), one
 * card per component in the new look, or the dynamic process property section. The dynamic
 * section carries a fixed warning when the core says its values are shared.
 */
import React from 'react';
import { SHARED_DYNAMIC_WARNING, type ResolvedCard } from '../../../processProperties';

export type SettingsCardProps = {
  card: ResolvedCard;
  newLook: boolean;
  children: React.ReactNode;
};

const SettingsCard: React.FC<SettingsCardProps> = ({ card, newLook, children }) => {
  const dynamic = card.kind === 'dynamic';
  const sectionClass = ['boomi-connector-section', newLook ? 'boomi-settings-card' : '', dynamic ? 'boomi-settings-dynamic' : '']
    .join(' ')
    .trim();
  const heading = <h3 className="boomi-connector-heading">{card.title}</h3>;

  return (
    <div className={sectionClass}>
      {newLook && card.source ? (
        <div className="boomi-settings-card-head">
          {heading}
          <span className="boomi-settings-source">{card.source}</span>
        </div>
      ) : (
        heading
      )}
      {dynamic && card.sharedWarning && (
        <p className="boomi-settings-note boomi-settings-note--warn" role="note">
          {SHARED_DYNAMIC_WARNING}
        </p>
      )}
      {children}
    </div>
  );
};

export default SettingsCard;
