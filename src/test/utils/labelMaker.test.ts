/**
 * @file labelMaker.test.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * Default labels for connection fields built from the Boomi field id.
 */
import { describe, it, expect } from 'vitest';
import labelMaker from '../../utils/labelMaker';

describe('labelMaker', () => {
  it('turns snake_case ids into words', () => {
    expect(labelMaker('private_certificate')).toBe('Private Certificate');
    expect(labelMaker('bootstrap_servers')).toBe('Bootstrap Servers');
    expect(labelMaker('sasl_mechanism')).toBe('Sasl Mechanism');
  });

  it('turns kebab-case ids into words', () => {
    expect(labelMaker('client-id')).toBe('Client Id');
  });

  it('keeps the existing camelCase, acronym and number handling', () => {
    expect(labelMaker('accessToken')).toBe('Access Token');
    expect(labelMaker('URLPath')).toBe('URL Path');
    expect(labelMaker('field2Name')).toBe('Field 2 Name');
    expect(labelMaker('url')).toBe('Url');
  });

  it('strips a leading @ and path segments', () => {
    expect(labelMaker('@attr_name')).toBe('Attr Name');
    expect(labelMaker('root/child/inner_field')).toBe('Inner Field');
  });

  it('ignores doubled, leading and trailing separators', () => {
    expect(labelMaker('__a__b__')).toBe('A B');
  });

  it('falls back to the original id when nothing is left to show', () => {
    expect(labelMaker('___')).toBe('___');
  });
});
