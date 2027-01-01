import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../context/pluginContext', async () => {
  const { ctx } = await import('./ctx');
  return { usePlugin: () => ctx };
});

import { mount } from './harness';
import { NEW, cfgFor, record } from '../../processProperties/fixtures';
import { resetWarnings } from '../../../processProperties';

beforeEach(() => resetWarnings());

// A connection whose field ids use snake_case, as the Kafka connector's do.
const kafka = () =>
  record([], {
    connections: {
      connection: [
        {
          id: 'conn-1',
          name: 'Kafka',
          field: [
            { id: 'bootstrap_servers', value: 'broker:9092' },
            { id: 'private_certificate', value: 'cert-id' },
            { id: 'url', value: 'https://example.test' },
          ],
        },
      ],
    },
  });

const labelText = (container: HTMLElement, fieldId: string) =>
  container.querySelector(`label[for="connectionForm-conn-1-${fieldId}"]`)?.textContent ?? '';

describe('connection field labels', () => {
  it('shows a snake_case field id as words', () => {
    const { container } = mount([kafka()], cfgFor(NEW));
    expect(labelText(container, 'private_certificate')).toContain('Private Certificate');
    expect(labelText(container, 'private_certificate')).not.toContain('_');
    expect(labelText(container, 'bootstrap_servers')).toContain('Bootstrap Servers');
  });

  it('leaves a plain id as before', () => {
    const { container } = mount([kafka()], cfgFor(NEW));
    expect(labelText(container, 'url')).toContain('Url');
  });

  it('lets a label set in the plugin config win over the default', () => {
    const config = {
      ...cfgFor(NEW),
      form: { 'connectionForm-conn-1': { private_certificate: { label: 'Certificate' }, bootstrap_servers: { label: 'Brokers List' } } },
    };
    const { container } = mount([kafka()], config);
    expect(labelText(container, 'private_certificate')).toContain('Certificate');
    expect(labelText(container, 'private_certificate')).not.toContain('Private');
    expect(labelText(container, 'bootstrap_servers')).toContain('Brokers List');
  });
});
