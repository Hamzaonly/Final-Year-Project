import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { creditsForDuration, maxSecondsForCredits } from '../src/server/creditsConfig';

describe('creditsConfig', () => {
  it('charges 1 credit per 30 seconds, rounded up', () => {
    assert.equal(creditsForDuration(0), 0);
    assert.equal(creditsForDuration(1), 1);
    assert.equal(creditsForDuration(30), 1);
    assert.equal(creditsForDuration(31), 2);
    assert.equal(creditsForDuration(3000), 100);
  });

  it('maps credits to session seconds', () => {
    assert.equal(maxSecondsForCredits(100), 3000);
    assert.equal(maxSecondsForCredits(0), 0);
  });
});
