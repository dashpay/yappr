// Proved reads and pure rules for a contract's moderation election.
import { Document } from '@dashevo/evo-sdk';

export const CHARTERS = 'EG7RGfV8fDTayC2FyVr8HwdpJh3fXDbVztcfE94UmN88';
const MAX_CONTENDERS = 100;

function readApplication(bytes, charters, platformVersion) {
  if (!bytes) return null;
  let document;
  try {
    document = Document.fromBytes(bytes, charters, 'electedCharter', platformVersion);
    const json = document.toJSON(platformVersion);
    return { id: json.$id, owner: json.$ownerId, target: json.targetContractId, proposal: json.submittedCharterId };
  } catch { return null; } finally { document?.free(); }
}

async function readContest(sdk, targetId, charters, platformVersion) {
  const state = await sdk.voting.contestedResourceVoteState({ dataContractId: CHARTERS, documentTypeName: 'electedCharter', indexName: 'byTargetContract', indexValues: [targetId], resultType: 'documentsAndVoteTally', limit: MAX_CONTENDERS });
  try {
    const winner = state.winner;
    return {
      contenders: state.contenders.map(contender => ({ id: contender.identityId.toBase58(), votes: contender.voteTally ?? 0, application: readApplication(contender.serializedDocument, charters, platformVersion) })),
      winner: winner ? { kind: winner.kind, id: winner.identityId?.toBase58() ?? null } : null,
    };
  } finally { state.free(); }
}

/** The contest for the moderation seat of `targetId` and the team that holds it. */
export async function readElection(sdk, targetId, platformVersion) {
  const charters = await sdk.contracts.fetch(CHARTERS);
  if (!charters) throw new Error(`Moderation charters contract ${CHARTERS} missing`);
  try {
    let contest = await readContest(sdk, targetId, charters, platformVersion);
    const team = await sdk.moderationCharters.team(targetId);
    const seated = team ? { leader: team.leaderId.toBase58(), id: team.electedCharterId.toBase58(), proposal: team.submittedCharterId.toBase58() } : null;
    team?.free();
    // The contest may have been awarded between the two reads.
    if (seated && !contest.winner) contest = await readContest(sdk, targetId, charters, platformVersion);
    return { targetId, ...contest, seated };
  } finally { charters.free(); }
}

/** Throws unless the seat is empty or held by the leader the contest elected. */
export function seatStatus({ contenders, winner, seated }) {
  const elected = winner?.kind === 'WonByIdentity' ? winner.id : null;
  if (!seated) {
    if (elected) throw new Error(`Contest won by ${elected}, but no team is seated`);
    return 'No team seated';
  }
  if (!elected) throw new Error(`Seated leader ${seated.leader} did not come from an election: the contest ${winner ? `ended ${winner.kind}` : 'has no winner'}`);
  if (elected !== seated.leader) throw new Error(`Seated leader ${seated.leader} did not win the election: the contest was won by ${elected}`);
  const application = contenders.find(contender => contender.id === elected)?.application;
  if (application && (application.id !== seated.id || application.proposal !== seated.proposal)) throw new Error(`Seated charter ${seated.id} is not the application ${application.id} that won the election`);
  return `Seated leader ${seated.leader} won the election (charter ${seated.id})`;
}

/**
 * Who is standing or seated, against the approved leaders. An applicant or an
 * elected leader nobody has approved yet is a warning: the election decides
 * who moderates. `seatStatus` judges whether a seated leader was elected.
 */
export function charterStatus({ targetId, contenders, winner, seated }, allowed) {
  const approved = `approved ${allowed.join(', ')}`;
  if (seated) {
    if (allowed.includes(seated.leader)) return `Seated leader ${seated.leader} is approved`;
    return { warn: `Seated leader ${seated.leader} is not an approved leader; ${approved}` };
  }
  if (winner) return { warn: `The contest ended ${winner.kind} and no team is seated` };
  if (contenders.length >= MAX_CONTENDERS) throw new Error(`Contender list saturated at ${contenders.length}; not every applicant was checked`);
  const invalid = contenders.filter(({ id, application }) => application?.owner !== id || application.target !== targetId);
  if (invalid.length) throw new Error(`Applications that could not be verified for this contract: ${invalid.map(({ id }) => id).join(', ')}`);
  const standing = contenders.map(({ id, votes }) => `${id} (${votes} votes)`).join(', ');
  if (contenders.every(({ id }) => allowed.includes(id))) return `${contenders.length} applicants${standing && `: ${standing}`}; ${approved}; election pending`;
  return { warn: `Election pending, no team seated. ${contenders.length} applicants: ${standing}; ${approved}` };
}
