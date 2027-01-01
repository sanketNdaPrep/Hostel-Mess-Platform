import { describe, expect, it } from 'vitest'
import {
  buildDisputeSteps,
  disputeOrigin,
  disputeOriginText,
  disputeOutcome,
  disputeOutcomeText,
  sortDisputesForStudent,
} from '@/lib/disputes/timeline'

describe('disputeOrigin', () => {
  it('is a student report when the student raised it, automatic otherwise', () => {
    expect(disputeOrigin('stu', 'stu')).toBe('student_report')
    expect(disputeOrigin('owner', 'stu')).toBe('automatic')
    expect(disputeOriginText('student_report')).toContain('You reported')
    expect(disputeOriginText('automatic')).toContain('paused')
  })
})

describe('disputeOutcome', () => {
  it('waits while the dispute is open or under review', () => {
    expect(disputeOutcome('OPEN', [])).toBe('waiting')
    expect(disputeOutcome('UNDER_REVIEW', [])).toBe('waiting')
  })
  it('reads the deciding ledger entry when resolved', () => {
    expect(disputeOutcome('RESOLVED', ['DISPUTE_ADJUSTMENT'])).toBe('credited')
    expect(disputeOutcome('RESOLVED', ['OWNER_MARKED_SERVED'])).toBe('counted_served')
    expect(disputeOutcome('RESOLVED', [])).toBe('resolved')
  })
  it('does not call an open dispute credited even if a stray entry exists', () => {
    expect(disputeOutcome('OPEN', ['DISPUTE_ADJUSTMENT'])).toBe('waiting')
  })
  it('closes a rejected dispute without a change and treats unknown as waiting', () => {
    expect(disputeOutcome('REJECTED', [])).toBe('closed')
    expect(disputeOutcome('weird', [])).toBe('waiting')
    expect(disputeOutcome(null, [])).toBe('waiting')
  })
  it('never shows a good tone for the waiting text, and explains history is not edited', () => {
    const waiting = disputeOutcomeText('waiting')
    expect(waiting.tone).toBe('wait')
    expect(waiting.detail).toContain('never edited')
    expect(disputeOutcomeText('credited').tone).toBe('good')
    expect(disputeOutcomeText('counted_served').tone).toBe('neutral')
  })
})

describe('buildDisputeSteps', () => {
  const created = '2027-01-02T05:00:00Z'
  it('is on the review step while waiting', () => {
    const steps = buildDisputeSteps({ status: 'OPEN', createdAt: created, resolvedAt: null })
    expect(steps.map((s) => s.state)).toEqual(['done', 'current', 'upcoming'])
    expect(steps[0]?.at).toBe(created)
    expect(steps[2]?.at).toBeNull()
  })
  it('is done with the decision time once resolved or rejected', () => {
    const resolved = buildDisputeSteps({ status: 'RESOLVED', createdAt: created, resolvedAt: '2027-01-03T05:00:00Z' })
    expect(resolved.map((s) => s.state)).toEqual(['done', 'done', 'done'])
    expect(resolved[2]?.at).toBe('2027-01-03T05:00:00Z')
    expect(buildDisputeSteps({ status: 'REJECTED', createdAt: created, resolvedAt: null }).every((s) => s.state === 'done')).toBe(true)
  })
})

describe('sortDisputesForStudent', () => {
  it('puts waiting disputes first, newest first inside each group, without changing the input', () => {
    const input = [
      { id: 'a', status: 'RESOLVED', createdAt: '2027-01-05T00:00:00Z' },
      { id: 'b', status: 'OPEN', createdAt: '2027-01-01T00:00:00Z' },
      { id: 'c', status: 'UNDER_REVIEW', createdAt: '2027-01-03T00:00:00Z' },
      { id: 'd', status: 'REJECTED', createdAt: '2027-01-06T00:00:00Z' },
    ]
    expect(sortDisputesForStudent(input).map((d) => d.id)).toEqual(['c', 'b', 'd', 'a'])
    expect(input.map((d) => d.id)).toEqual(['a', 'b', 'c', 'd'])
  })
})
