import { afterEach, describe, expect, it, vi } from 'vitest';
import { Document } from '@dashevo/evo-sdk';
import { charterStatus, readElection, seatStatus } from './charter-election.mjs';

const target = 'target';
const owner = 'owner';
const application = (id, changes) => ({ id: `charter-${id}`, owner: id, target, proposal: `proposal-${id}`, ...changes });
const contender = (id, changes) => ({ id, votes: 0, application: application(id, changes) });
const seat = (leader, changes) => ({ leader, id: `charter-${leader}`, proposal: `proposal-${leader}`, ...changes });
const won = id => ({ kind: 'WonByIdentity', id });
const election = changes => ({ targetId: target, contenders: [], winner: null, seated: null, ...changes });
afterEach(() => vi.restoreAllMocks());

describe('a pending election', () => {
  it('passes with no applicant, or only approved ones', () => {
    expect(charterStatus(election(), [owner])).toBe('0 applicants; approved owner; election pending');
    expect(charterStatus(election({ contenders: [contender('alice')] }), ['alice'])).toContain('1 applicants: alice (0 votes)');
    expect(seatStatus(election({ contenders: [contender('alice')] }))).toBe('No team seated');
  });
  it('warns about community applicants, naming each with its votes', () => {
    const contenders = [contender('alice'), { ...contender('bob'), votes: 3 }];
    expect(charterStatus(election({ contenders }), [owner])).toEqual({ warn: 'Election pending, no team seated. 2 applicants: alice (0 votes), bob (3 votes); approved owner' });
    expect(charterStatus(election({ contenders }), ['alice']).warn).toContain('bob');
  });
  it('fails on an application it cannot tie to the applicant and this contract', () => {
    for (const bad of [{ ...contender('mallory'), application: null }, contender('mallory', { owner: 'alice' }), contender('mallory', { target: 'other' })]) {
      expect(() => charterStatus(election({ contenders: [contender('alice'), bad] }), [owner])).toThrow('could not be verified for this contract: mallory');
    }
  });
  it('fails when the contender list is saturated', () => {
    expect(() => charterStatus(election({ contenders: Array.from({ length: 100 }, (_, n) => contender(`c${n}`)) }), [owner])).toThrow('saturated');
  });
});

describe('a seated leader', () => {
  const seated = election({ contenders: [contender('alice'), contender('bob')], winner: won('alice'), seated: seat('alice') });
  it('is a warning until approved when it won the election', () => {
    expect(seatStatus(seated)).toBe('Seated leader alice won the election (charter charter-alice)');
    expect(charterStatus(seated, [owner])).toEqual({ warn: 'Seated leader alice is not an approved leader; approved owner' });
    expect(charterStatus(seated, ['alice'])).toBe('Seated leader alice is approved');
    expect(seatStatus({ ...seated, contenders: [] })).toContain('won the election');
  });
  it.each([
    ['no winner', { winner: null }, 'has no winner'],
    ['a locked contest', { winner: { kind: 'Locked', id: null } }, 'ended Locked'],
    ['a contest without a winner', { winner: { kind: 'NoWinner', id: null } }, 'ended NoWinner'],
    ['another winner', { winner: won('bob') }, 'the contest was won by bob'],
    ['another charter', { seated: seat('alice', { id: 'forged' }) }, 'Seated charter forged is not the application'],
    ['another proposal', { seated: seat('alice', { proposal: 'forged' }) }, 'is not the application'],
  ])('fails with %s, approved or not', (_, changes, message) => {
    expect(() => seatStatus({ ...seated, ...changes })).toThrow(message);
  });
  it('fails when the winner was never seated, and warns when the contest elected nobody', () => {
    expect(() => seatStatus(election({ winner: won('alice') }))).toThrow('won by alice, but no team is seated');
    const locked = election({ contenders: [contender('alice')], winner: { kind: 'Locked', id: null } });
    expect(seatStatus(locked)).toBe('No team seated');
    expect(charterStatus(locked, [owner])).toEqual({ warn: 'The contest ended Locked and no team is seated' });
  });
});

describe('reading the election', () => {
  const identifier = id => ({ toBase58: () => id });
  const state = winner => ({ contenders: [{ identityId: identifier('alice'), voteTally: 2, serializedDocument: new Uint8Array([1]) }], winner: winner && { kind: 'WonByIdentity', identityId: identifier(winner) }, free: vi.fn() });
  const sdkWith = (states, leader) => ({
    contracts: { fetch: vi.fn(async () => ({ free: vi.fn() })) },
    voting: { contestedResourceVoteState: vi.fn(async () => states.shift()) },
    moderationCharters: { team: vi.fn(async () => leader && { leaderId: identifier(leader), electedCharterId: identifier(`charter-${leader}`), submittedCharterId: identifier(`proposal-${leader}`), free: vi.fn() }) },
  });
  const decoded = () => vi.spyOn(Document, 'fromBytes').mockReturnValue({ toJSON: () => ({ $id: 'charter-alice', $ownerId: 'alice', targetContractId: target, submittedCharterId: 'proposal-alice' }), free: vi.fn() });

  it('reads applicants with the application each one filed', async () => {
    decoded();
    const sdk = sdkWith([state()], null);
    await expect(readElection(sdk, target, 1)).resolves.toEqual(election({ contenders: [{ ...contender('alice'), votes: 2 }] }));
    expect(sdk.voting.contestedResourceVoteState).toHaveBeenCalledWith(expect.objectContaining({ indexName: 'byTargetContract', indexValues: [target], resultType: 'documentsAndVoteTally' }));
  });
  it('leaves an unreadable application unverified', async () => {
    vi.spyOn(Document, 'fromBytes').mockImplementation(() => { throw new Error('bad bytes'); });
    const read = await readElection(sdkWith([state()], null), target, 1);
    expect(read.contenders[0].application).toBeNull();
    expect(() => charterStatus(read, ['alice'])).toThrow('could not be verified');
  });
  it('reads the contest again when it was awarded between the two reads', async () => {
    decoded();
    const sdk = sdkWith([state(), state('alice')], 'alice');
    expect(seatStatus(await readElection(sdk, target, 1))).toContain('alice won the election');
    await expect(readElection(sdkWith([state(), state()], 'alice'), target, 1).then(seatStatus)).rejects.toThrow('has no winner');
  });
});
